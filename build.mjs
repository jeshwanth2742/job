import {writeFileSync} from 'node:fs';
import {settings,searchRequest,prepare,rank,updates} from './src/nodes.mjs';
import {columns} from './src/config.mjs';
const nodes=[], connections={};
const id=()=> '4f37a2dc-1218-43f2-9351-' + String(nodes.length+1).padStart(12,'0');
function add(name,type,typeVersion,x,y,parameters={},options={}) {
  nodes.push({id:id(),name,type:'n8n-nodes-base.'+type,typeVersion,position:[x,y],parameters,...options});
}
function link(a,b,out=0) {
  const {main} = connections[a] ??= {main:[]};
  (main[out] ??= []).push({node:b,type:'main',index:0});
}
function chain(...names) { names.slice(1).forEach((n,i)=>link(names[i],n)); }
function code(name,x,y,body) {
  add(name,'code',2,x,y,{mode:'runOnceForAllItems',jsCode:body});
}
function branch(name,x,y,condition) {
  add(name,'if',2.2,x,y,{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},
    conditions:[{id:id(),leftValue:'={{ '+condition+' }}',rightValue:'',
      operator:{type:'boolean',operation:'true',singleValue:true}}],combinator:'and'},options:{}});
}
function sheet(name,x,y,tab,operation) {
  const write = operation !== 'read';
  const parameters = {resource:'sheet',operation,
    documentId:{__rl:true,mode:'url',value:"={{ $('Workbook').first().json.url }}"},
    sheetName:{__rl:true,mode:'name',value:tab}, options:{}};
  if (write) {
    parameters.columns={mappingMode:'autoMapInputData',value:{},matchingColumns:['job_id'],
      schema:columns.map(c=>({id:c,displayName:c,required:false,defaultMatch:c==='job_id',
        display:true,type:'string',canBeUsedToMatch:true})),attemptToConvertTypes:false,convertFieldsToString:false};
    parameters.options={cellFormat:'RAW',handlingExtraData:'error'};
    if (operation==='appendOrUpdate') parameters.options.useAppend=true;
  }
  add(name,'googleSheets',4.6,x,y,parameters,write ? {} : {alwaysOutputData:true});
}
function note(name,x,y,width,height,color,content){
  add(name,'stickyNote',1,x,y,{width,height,color,content});
}
const retry={retryOnFail:true,maxTries:3,waitBetweenTries:5000};
add('Run now','manualTrigger',1,0,0);
add('Daily','scheduleTrigger',1.2,0,180,{rule:{interval:[{field:'days',daysInterval:1,triggerAtHour:9,triggerAtMinute:0}]}});
add('Workbook','set',3.4,220,80,{assignments:{assignments:[{id:id(),name:'url',value:'PASTE_YOUR_GOOGLE_SHEETS_URL_HERE',type:'string'}]},options:{}});
sheet('Read profile',440,80,'Profile','read');
code('Preferences',660,80,settings+"\nreturn [{json:settings($input.all().map(i=>i.json))}];");
sheet('Read matches',880,80,'Matches','read');
code('Search URL',1100,80,searchRequest+"\nreturn [{json:{url:searchRequest($('Preferences').first().json)}}];");
add('Search Himalayas','httpRequest',4.2,1320,80,{method:'GET',url:'={{ $json.url }}',authentication:'none',options:{timeout:30000}},retry);
code('Select new jobs',1540,80,prepare+"\nreturn [{json:prepare($('Preferences').first().json,$('Read matches').all().map(i=>i.json),$input.first().json,Date.now())}];");
branch('New jobs?',1760,80,'$json.jobs.length > 0');
add('Ask Gemini','httpRequest',4.2,1980,-40,{method:'POST',
  url:"={{ 'https://generativelanguage.googleapis.com/v1beta/models/' + $('Preferences').first().json.model + ':generateContent' }}",
  authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth',sendBody:true,
  contentType:'json',specifyBody:'json',jsonBody:'={{ JSON.stringify($json.body) }}',options:{timeout:90000}},retry);
code('Rank and preview',2200,100,rank+"\nreturn [{json:rank($('Preferences').first().json,$('Select new jobs').first().json,$input.first().json,Date.now(),"+JSON.stringify(columns)+")}];");
branch('Live mode?',2420,100,"$json.mode === 'live'");
add('Preview only','noOp',1,2640,280);
branch('Rows to save?',2640,0,'$json.writes.length > 0');
code('Rows',2860,-100,'return $input.first().json.writes.map(json => ({json}));');
sheet('Save matches',3080,-100,'Matches','appendOrUpdate');
code('One digest',3300,60,`const p = $('Rank and preview').first().json;
if (p.mode !== 'live' || !p.digestIds.length) return [];
return [{json:{recipient:p.recipient, subject:p.subject, html:p.html}}];`);
add('Email me','gmail',2.1,3520,60,{resource:'message',operation:'send',sendTo:'={{ $json.recipient }}',
  subject:'={{ $json.subject }}',emailType:'html',message:'={{ $json.html }}',options:{appendAttribution:false}});
code('Receipt',3740,60,updates+"\nreturn updates($('Rank and preview').first().json,$input.first().json).map(json=>({json}));");
sheet('Mark sent',3960,60,'Matches','update');
link('Daily','Workbook');
chain('Run now','Workbook','Read profile','Preferences','Read matches','Search URL','Search Himalayas','Select new jobs','New jobs?','Ask Gemini','Rank and preview','Live mode?','Rows to save?','Rows','Save matches','One digest','Email me','Receipt','Mark sent');
link('New jobs?','Rank and preview',1);
link('Live mode?','Preview only',1);
link('Rows to save?','One digest',1);
note('Setup',-80,-310,1040,210,5,'## 1   Connect your tracker\nPaste the spreadsheet URL in **Workbook**. Use the same Sheets account in Read profile, Read matches, Save matches and Mark sent.\n\nSet up **Ask Gemini** with your x-goog-api-key credential and **Email me** with Gmail. Leave Profile in preview for the first run.');
note('Search',1050,-310,980,175,4,'## 2   Find and compare remote jobs\nOne recent page from [Himalayas](https://himalayas.app). Filter by your Profile, skip duplicates, then send one batch of job descriptions to Gemini. No profile details go to Gemini.');
note('Preview',2160,-310,640,170,6,'## 3   Review before sending\nOpen **Rank and preview** to see rows, warnings and email. Change Profile mode to **live** when ready.');
note('Delivery',2880,-350,1240,172,5,'## 4   Save and notify\nOnly a successful Gmail response marks a job Sent. No matches means no email. For daily runs, publish and keep n8n running. Schedule uses Asia/Kolkata.');
writeFileSync('Job-Scout.json',JSON.stringify({name:'Job Scout • Personal remote job alerts',nodes,connections,
  active:false,settings:{executionOrder:'v1',timezone:'Asia/Kolkata'},pinData:{},tags:[]},null,2)+'\n');
