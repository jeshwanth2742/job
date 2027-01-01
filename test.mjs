import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {settings,prepare,rank,searchRequest,updates} from './src/nodes.mjs';
import {profile,columns} from './src/config.mjs';
const wf = JSON.parse(readFileSync(new URL('./Job-Scout.json',import.meta.url)));
const conf = (values={})=>settings(profile.map(([setting,v])=>({setting,value:values[setting] ?? v})));
const now=Date.UTC(2027,0,1);
const p=conf();
function ad(id,changes={}) {
  const guid='https://himalayas.app/companies/example/jobs/'+id;
  return {guid,applicationLink:guid+'?utm_source=api',title:'Software Engineer '+id,companyName:'Example',
    description:'<p>Python &amp; JS.</p>',expiryDate:now/1000+2000,seniority:['Entry-level'],...changes};
}
const data=(ref,x={})=>({ref,required:['JS','Python','python','Rust'],preferred:['JavaScript','AWS'],
  freshers:true,experience:'Fresh graduates welcome',years:1,summary:'A test listing.',...x});
const response=results=>({candidates:[{content:{parts:[{text:JSON.stringify({results}),thoughtSignature:'ignored'}]}}]});
function plan(jobs,results,history=[],options={}) {
  const pref=conf(options);
  return rank(pref,prepare(pref,history,{jobs},now),response(results),now,columns);
}
test('safe default and validated settings',()=>{
  assert.equal(p.mode,'preview');
  assert.throws(()=>conf({mode:'live'}),/recipient/);
  assert.throws(()=>conf({min_match:''}),/min_match/);
  assert.throws(()=>conf({model:'gemini-xyz?key=wrong'}),/model/);
  assert.equal(conf({max_years:0}).maxYears,0);
  assert.match(searchRequest(conf({search:'AI & ML'})),/AI%20%26%20ML/);
});
test('title filter, expiration, duplicate, seniority and unsafe link checks before Gemini',()=>{
  const jobs=[ad(1),ad(1),ad(2,{expiryDate:1}),ad(3,{title:'Senior Developer'}),ad(4,{title:'Retail sales'}),
    ad(5,{applicationLink:'https://himalayas.app.example.com/test'}),ad(6,{seniority:['Senior']})];
  const b=prepare(p,[],{jobs},now);
  assert.equal(b.jobs.length,1);
  assert.equal(b.warnings.length,1);
  assert.deepEqual(JSON.parse(b.body.contents[0].parts[0].text),[{ref:1,title:'Software Engineer 1',description:'Python & JS.'}]);
  assert.throws(()=>prepare(p,[],{},now),/jobs array/);
});
test('rank by distinct required skills, preserve source fields and reorder by ref',()=>{
  const x=plan([ad(1),ad(2)],[data(2,{required:['SQL']}),data(1)]);
  assert.deepEqual(x.digestIds,[ad(2).guid,ad(1).guid]);
  assert.deepEqual(Object.keys(x.writes[0]),columns);
  assert.equal(x.writes[0].match_percentage,67);
  assert.equal(x.writes[0].missing_skills,'Rust');
  assert.equal(x.writes[0].preferred_skills,'AWS');
  assert.equal(x.writes[0].application_url,ad(1).applicationLink);
});
test('review or skip for unknowns, high experience or low coverage',()=>{
  const x=plan([ad(1),ad(2),ad(3),ad(4)],[data(1,{required:[]}),data(2,{years:null,freshers:false}),
    data(3,{years:3,freshers:false}),data(4,{required:['C++']})]);
  assert.deepEqual(x.writes.map(r=>r.recommendation),['Review','Review','Skip','Skip']);
  assert.equal(x.writes[0].match_percentage,'');
  assert.equal(x.html,'');
  assert.equal(plan([ad(1)],[data(1,{years:null,freshers:false})],[],{unknown_experience:'allow'}).digestIds.length,1);
});
test('partial bad output is isolated, total failures are visible',()=>{
  const x=plan([ad(1),ad(2)],[data(2),data(1),data(1)]);
  assert.equal(x.writes.length,1);
  assert.equal(x.warnings.length,1);
  assert.throws(()=>plan([ad(1)],[]),/No valid/);
  assert.throws(()=>rank(p,prepare(p,[],{jobs:[ad(1)]},now),{},now,columns),/usable JSON/);
});
test('escape HTML and spreadsheet formulas',()=>{
  const x=plan([ad(1,{companyName:'=1+2'})],[data(1,{summary:'<img src=x onerror=bad()>'})]);
  assert.equal(x.writes[0].company,"'=1+2");
  assert.ok(x.html.includes('&lt;img') && !x.html.includes('<img'));
});
test('no double alert, awaiting Gmail receipt, digest limit and retry',()=>{
  const jobs=[ad(1),ad(2)], x=plan(jobs,[data(1),data(2)],[],{digest_size:1});
  assert.equal(x.digestIds.length,1);
  assert.throws(()=>updates(x,{}),/Gmail/);
  assert.equal(plan(jobs,[],x.writes).analysed,0);
  const y=updates(x,{id:'gmail-id'});
  const history=x.writes.map(r=>({...r,...y.find(a=>a.job_id===r.job_id)}));
  assert.deepEqual(plan(jobs,[],history).digestIds,[ad(2).guid]);
  history[1].application_status='Applied';
  assert.deepEqual(plan(jobs,[],history).digestIds,[]);
});
test('expired listing cleared without overwriting application progress',()=>{
  const original=plan([ad(1)],[data(1)]).writes[0];
  const x=plan([],[],[{...original,expires_utc:new Date(now-1).toISOString(),application_status:'Applied'}]);
  assert.equal(x.writes[0].application_url,'');
  assert.equal(x.writes[0].recommendation,'Expired');
  assert.ok(!('application_status' in x.writes[0]));
  assert.equal(x.html,'');
});
test('n8n node code compiles, all connections resolve and preview is terminal',()=>{
  const names = new Set(wf.nodes.map(n=>n.name));
  for (const n of wf.nodes) {
    if(n.parameters.jsCode) new Function('$input','$',n.parameters.jsCode);
    assert.ok(!n.credentials);
  }
  for (const [from,{main}] of Object.entries(wf.connections)) {
    assert.ok(names.has(from));
    for (const e of main.flat()) assert.ok(names.has(e.node));
  }
  assert.equal(wf.connections['Live mode?'].main[1][0].node,'Preview only');
  assert.equal(wf.connections['Preview only'],undefined);
  assert.equal(wf.active,false);
});
