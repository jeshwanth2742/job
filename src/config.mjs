export const columns = [
  'date','company','role','match_percentage','recommendation','application_status',
  'application_url','matched_skills','missing_skills','experience','fresher_friendly',
  'location','summary','reason','preferred_skills','notification_status','expires_utc','source','job_id'
];

// Editable sample settings live in the workbook. No profile data is bundled in the workflow.
export const profile = [
  ['mode','preview','Start in preview. Set to live to save results and send email.'],
  ['recipient','','Use your own Gmail address. Required for live mode only.'],
  ['country','IN','Two-letter country code. Includes eligible worldwide remote jobs.'],
  ['search','software','One search phrase, such as software or machine learning.'],
  ['seniority','Entry-level','Choose a seniority level from the list.'],
  ['titles','developer, engineer, software, machine learning, AI, data science, Python','Match any comma-separated phrase in a title. Clear to allow all.'],
  ['skills','Python, JavaScript, SQL, Git, REST APIs, Docker, FastAPI, PyTorch, Machine Learning, GitHub','Enter your own skills, separated by commas.'],
  ['max_years',1,'Highest minimum years of experience you will consider.'],
  ['unknown_experience','review','Review saves unconfirmed roles without emailing. Allow includes them.'],
  ['min_match',50,'Minimum required skill coverage for alerts, from 0 to 100.'],
  ['batch_size',4,'New jobs to analyse per run, from 1 to 8.'],
  ['digest_size',3,'Maximum jobs in a single email, from 1 to 8.'],
  ['model','gemini-3.5-flash-lite','Use a Gemini model available to your API key.']
];
