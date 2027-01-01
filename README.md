# Job Scout

A job seeker can miss new vacancies while checking job boards every day. Job Scout checks one public remote job feed, compares new openings with your skills, and emails a short list with the original application links. You decide where to apply. No employer or recruiter needs access to your workflow.

## First run in your existing n8n

1. Keep your working **Job Application Tracker**. This is a second workflow. You can keep using the original form for jobs you find yourself.
2. In your existing Google spreadsheet choose **File → Import → Upload**. Choose the included **Job-Scout.xlsx**, then **Insert new sheet(s)**. Keep your existing Jobs tab. Check that the two new tabs are named exactly **Profile** and **Matches**. If those names already exist, use a separate new Google spreadsheet for this demo. Keep it private.
3. Open **Profile**. Edit only the blue and yellow cells in column B. Leave **B2** as **preview**. Enter your own email in **B3**. The other values are an editable example. Try the sample first or enter your own skills, target country and job titles. Use a number like 50 for a 50% threshold.
4. In n8n, create a **new blank workflow**. Open the three-dot menu → **Import from File** → **Job-Scout.json**. Do not import into your original workflow.
5. Double-click **Workbook**. Replace the placeholder value for **url** with the spreadsheet URL copied from your browser. All four Sheets nodes use that value. If the editor needs sample data to resolve the URL, execute Workbook once.
6. Reconnect your saved credentials using the table below. Leave the node names unchanged because expressions refer to them.
7. Click **Execute workflow** using **Run now**. Open **Rank and preview → Output → JSON**. Check the rows under `writes`, the warnings and the jobs selected in `digestIds`. Preview uses the live search and Gemini API. It stops before writing or sending.
8. When ready, change **Profile!B2** to **live**. Run the whole workflow once. Review **Matches** and check your inbox. A run with zero shortlisted jobs sends no email. Do not execute individual write or send nodes with old input data.
9. For automatic checks, open **Daily** and change the time if desired. The default is 9 AM in Asia/Kolkata. **Publish** the workflow and keep Docker and n8n running. If your computer is asleep, scheduled runs can be missed.

| Node | Credential to select |
| --- | --- |
| Read profile, Read matches, Save matches, Mark sent | Your existing Google Sheets OAuth2 account on each node |
| Ask Gemini | Generic Credential Type → Header Auth → your working Header Auth account. The header name is `x-goog-api-key`. Its value is the Gemini API key only. |
| Email me | Your existing Gmail OAuth2 account |
| Search Himalayas | None |

The JSON contains no credential IDs, personal addresses or API keys. Store keys only in n8n Credentials. If a Google client secret has been shared in a screenshot, generate a replacement in Google Auth Platform → Clients, update the affected Sheets and Gmail credentials, verify both and disable the exposed secret. Keep the sheet private because editors can change the email recipient.

## How to read a result

- The API filters by country and seniority. Results can include worldwide remote roles. Check the employer's timezone, legal and location requirements manually. This initial version searches the most recent page, up to 20 results. It does not scrape job boards.
- The workflow checks title phrases, skips duplicate source IDs and expired jobs, and processes up to **batch_size** new jobs. Search uses one phrase. The separate **titles** list allows any one whole phrase. Leave it blank to remove that filter.
- Gemini sees the role and up to 6,000 characters of each job description. It extracts requirements, optional skills and experience. Your skills and email are kept out of the model request. AI can misinterpret a listing.
- JavaScript counts unique required skills shared with your profile. Python and SQL out of Python, SQL and Docker give **67%** after rounding. Optional skills do not change the score. Common aliases like JS and JavaScript count once. This score measures skill coverage only.
- **Shortlist** means the score reaches your cutoff and experience meets your rule. An explicit invitation to fresh graduates can override a listed minimum. **Review** covers missing skill requirements or unclear experience. Set **unknown_experience** to **allow** to consider unclear experience. **Skip** covers below-threshold or too-experienced roles.
- Mark your own progress in **application_status**. The workflow checks the stable **job_id** and leaves existing application progress alone. It clears expired listing details during live runs and keeps the reference and tracking history. Jobs may close early.
- You get at most one ranked digest per run. Extra shortlisted jobs stay **Pending** until a later run. Pending items are scored snapshots. Mark a pending row **Passed** to suppress it after changing your preferences. Previously analysed jobs are not automatically rescored. To start a different search with a clean history, use a fresh copy of the template.
- Job data comes from [Himalayas](https://himalayas.app/api). Each application link uses the supplied applicationLink. Keep the tracker personal and follow the [API terms](https://himalayas.app/terms#api). Use synthetic examples in public demos.

## If something goes wrong

| Symptom | Check |
| --- | --- |
| No results | Inspect fetched and analysed in Rank and preview. Broaden search or clear titles. Jobs already in Matches are skipped. |
| Sheets shows missing columns | Keep the original template headers. Save matches uses Append or Update Row. Mark sent uses Update Row. Both match on job_id and map automatically. |
| 403 on Ask Gemini | Use the same Header Auth credential that succeeded in your original workflow. Check the Gemini API restriction and access for the key's own project. |
| 404 on Ask Gemini | Update Profile model to an available model ID supporting generateContent and JSON output. The template uses the model that worked in your test. |
| 429 or 503 | Wait before running again. Check your Gemini limit or reduce batch size. HTTP nodes allow three attempts with a five-second wait between attempts. |
| Invalid Gemini result | Inspect Ask Gemini and Rank and preview. Invalid individual entries are skipped with a warning. An unusable full response stops the run. |
| Google authentication expired | Reconnect the relevant OAuth credential. Apps in external testing may require reauthorization after seven days. |
| Email succeeded but Mark sent failed | Check Gmail Sent and set notification_status to Sent for delivered rows before retrying. A retry can otherwise send duplicates. Avoid overlapping runs. |

## Cost and source code

Himalayas provides a public search endpoint without a key. Your local setup can use existing n8n, Sheets and Gmail accounts. Gemini usage depends on the model, region, quota and billing settings of your project. One nonempty batch normally makes one model request. Preview and retries also count. No additional paid service is required by this code.

**Job-Scout.json** is ready to import. No build step is needed. The source folder and build script are for editing the workflow outside n8n. With Node.js 20 or newer, run these commands from the extracted folder.

```sh
node build.mjs
node --test test.mjs
```

The build regenerates the workflow JSON. The Excel template is included separately. Tests use synthetic job descriptions and simulated API responses, with no login or email delivery.
