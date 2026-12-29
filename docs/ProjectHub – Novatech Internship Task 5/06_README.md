# ProjectHub

**A private project and task tracker for the Novatech internship**

[Open the app](https://projecthub-production-d6c80874.up.railway.app) · [Health check](https://projecthub-production-d6c80874.up.railway.app/api/health) · [API guide](https://projecthub-production-d6c80874.up.railway.app/api-docs) · [Repository](https://github.com/bhavya-9396/ProjectHub)

ProjectHub brings deadlines, priorities and progress together. When work spans several projects, a list alone makes it hard to see what is late or what to tackle next. The overview shows unfinished work and the task list narrows it down by keyword, status, priority, project and deadline.

## Try it

Register a new account, try a sample project, or add your own. Open a project and add tasks. Choose **Mark done**, then open the dashboard to see updated progress. Select **Overdue** to review outstanding deadlines. Try a filter, change the page size and refresh. The URL preserves your filters. Sign out before leaving a shared computer.

## What the three tasks deliver

| Stage | Implementation |
| --- | --- |
| 3 · REST API | Express routes, validators, parameterized SQLite repositories, full and partial updates, cascading deletion and an API explorer |
| 4 · Accounts | bcrypt, database-backed sessions, authenticated routes, ownership checks and single-use recovery links |
| 5 · Full stack | Dashboard, project details, task lists, account editing, combined search and filters, server pagination, loading indicators, confirmations and error messages |

## Architecture

The browser loads HTML, CSS and vanilla JavaScript from the Express origin. No frontend build or separate API host is needed. The welcome screen handles account forms. The shared workspace handles dashboard, project, task, profile and API explorer routes. Forms send JSON with a same-origin custom header. Success refreshes records and totals. Failed validation leaves input available for editing.

```text
public/                 Landing, auth forms, workspace and responsive styles
  ↓ JSON over HTTPS
src/app.js              Express, Helmet, cookies and CSRF checks
src/middleware/         Session identity and JSON errors
src/routes/             Account, navigation and resource endpoints
src/controllers/        Request handlers and validation
src/validators/         Body, ID and query contracts
src/repositories/       Owner-scoped writes, filtered reads and metrics
src/config/database.js  SQLite connection and startup
src/database/           Versioned schema and optional private samples
test/                   Node integration tests
scripts/                Browser workflow and Railway deployment
postman/                Local and Railway collections
docs/                   Task 5 overview, evidence and evaluation report
```

A user owns projects, sessions and at most one active reset token. A project owns tasks. Project deletion cascades to its tasks. SQLite foreign keys are enabled at startup. Updating a password revokes sessions and reset tokens in one statement. Passwords use bcrypt cost 12. Cookie and recovery secrets are random, with only digests persisted. Sessions expire after seven days. Production cookies are Secure, HttpOnly and SameSite=Lax. The API checks ownership on the server, including task reassignment. Account closure requires an empty workspace and current password.

List queries filter before counting, sort by descending ID and bind LIMIT and OFFSET. The dashboard uses aggregated counts and compact per-project progress summaries. Its pending, in-progress, completed and overdue links navigate to filtered tasks. Dates are interpreted in UTC. SQLite search ignores ASCII case and treats % and _ literally.

## Install and run

Use Node.js 22 or newer, npm and Git. SQLite starts automatically. Allow the pinned sqlite3 install script. Native compilation may require Python and a C++ toolchain if a prebuilt binary is unavailable.

```powershell
git clone https://github.com/bhavya-9396/ProjectHub.git
Set-Location ProjectHub
npm ci
Copy-Item .env.example .env
npm start
```

For local development open http://localhost:3000 or run `npm run dev` for watch mode. Keep APP_ORIGIN identical to the browser origin. Keep secrets in ignored .env files or Railway Variables.

| Setting | Purpose |
| --- | --- |
| PORT | HTTP listener, default 3000 |
| NODE_ENV | development locally, production on Railway |
| AUTH_DB_PATH | SQLite file, default ./data/private-v1.sqlite. On Railway use /data/private-v1.sqlite |
| DB_PATH | Local compatibility fallback if AUTH_DB_PATH is absent |
| APP_ORIGIN | Exact browser origin without trailing slash |
| RESEND_API_KEY and MAIL_FROM | Sender API key and verified sender address |
| APP_REVISION | Git SHA for uploaded deployments |

### Database and deployment

Back up the persistent volume before schema changes. Startup applies schema.sql transactionally. Version 2 adds indexes for owner/status and project/status/priority without moving records. The original unowned demo stays separate. Never point the shared demo at the private file.

Railway runs one Node process with one SQLite volume mounted at /data, npm start as the start command and /api/health as the readiness check. The server trusts one proxy hop. Link the Railway CLI to the existing production service before running `./scripts/deploy.ps1` from a clean main checkout. It checks the linked service and uploads committed application files. Verify the service status, compare /api revision with the deployed SHA and run the browser checks. Direct GitHub autodeploy is not configured.

## Tests

```powershell
npm test
npm audit --omit=dev
node scripts/verify-browser.js
```

The Node tests use temporary SQLite databases. The browser script uses installed Google Chrome and a disposable account. Its default run starts a local server, checks refresh and restart persistence, and saves local evidence in .qa. Only run with --live when authorized to create and remove isolated test records on Railway.

Import postman/Railway.postman_collection.json for the live API or ProjectHub.postman_collection.json for local testing. Enable cookies and run in order with no environment selected for generated credentials and cleanup. Optional testEmail and testPassword override the generated account. Recovery requests require private recoveryEmail, resetToken and newPassword values and are skipped by default.


## Task 5 evidence

[Submission ZIP](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/ProjectHub-Task-5.zip) · [Overview PDF](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/01_ProjectHub_Full_Stack_Application_Overview.pdf) · [Testing PDF](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/02_ProjectHub_Testing_Report.pdf) · [Deployment PDF](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/05_Deployment_Details.pdf)

The Node suite passed 38 tests. Production Newman passed all 68 assertions across 34 requests. The acceptance matrix records 61 passing scenarios and one failed live recovery request. The reset flow was verified locally using an isolated mail capture.

[All 19 browser captures](https://github.com/bhavya-9396/ProjectHub/tree/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/03_Application_Screenshots)

![Private projects and progress in the live workspace](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/03_Application_Screenshots/05-Projects.png)

![Search results and filters](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/03_Application_Screenshots/13-Priority.png)

## Limitations and next steps

Live password recovery returns 503 until RESEND_API_KEY and MAIL_FROM are configured. Sender verification and inbox testing remain necessary. Login and registration work independently. SQLite and process-local rate limits suit a single instance. Large portfolios could benefit from a paged project picker and full-text search. Mobile checks use a Chrome viewport. The implemented workflows cover private planning, editing and tracking through a single deployment.

[Detailed API reference](04_API_Documentation/API_DOCUMENTATION.md) · [Testing report](02_ProjectHub_Testing_Report.pdf)

# ProjectHub | API reference

Base URL https://projecthub-production-d6c80874.up.railway.app

Use JSON with Content-Type application/json. Send X-ProjectHub: 1 on every write, including login. Browsers must use the same origin. Keep the session cookie returned by registration or login. The browser and Postman cookie jar do this automatically. No bearer token is needed.

## Accounts

| Method and path | JSON fields | Success |
| --- | --- | --- |
| POST /api/auth/signup | name, email, password | 201, profile and new session |
| POST /api/auth/login | email, password | 200, profile and replacement session |
| GET /api/auth/me | Signed-in cookie | 200, profile |
| POST /api/auth/logout | Signed-in cookie, {} | 200, loggedOut true |
| POST /api/auth/forgot-password | email | 202, generic acknowledgement when configured |
| POST /api/auth/reset-password | token, password | 200, reset true and sessions revoked |
| GET /api/health | Public | 200, database query succeeded |

Names are trimmed and limited to 80 characters. Emails are unique after trimming and lowercasing. Passwords need 10 or more characters with uppercase, lowercase and a digit, within bcrypt's 72-byte limit. The browser also checks confirmation. Never put real passwords in saved requests.

### Signup example
```json
{"name":"Reviewer","email":"reviewer@example.org","password":"{{testPassword}}"}
```

### Profile response
```json
{"success":true,"data":{"id":1,"name":"Reviewer","email":"reviewer@example.org",
"created_at":"2026-12-28 10:00:00","updated_at":"2026-12-28 10:00:00"}}
```

Login uses the same body without name. Recovery takes {"email":"reviewer@example.org"}. Reset takes {"token":"{{resetToken}}","password":"{{newPassword}}"}. A newer link supersedes an older one. The link expires after 20 minutes. HTTP 202 acknowledges the request and does not establish inbox delivery.

## Private projects and tasks

For both /api/projects and /api/tasks use GET for lists (200) or POST to create (201). Append /:id for GET, PUT, PATCH and DELETE (200). IDs are positive integers. GET /api/tasks?project_id=1 filters the signed-in user's tasks. PUT requires every editable field shown below. PATCH accepts any nonempty subset. DELETE returns the ID and cascades from projects to tasks. POST /api/sample with {} creates a starter project and two tasks only in an empty workspace.

```json
{"name":"Release","description":null,"status":"active","due_date":"2027-05-01"}
{"project_id":1,"title":"Review","status":"todo","priority":"high",
 "description":null,"due_date":null}
```

Create requires name (120 characters maximum) or title (160 maximum) and project_id. Descriptions allow 2000 characters. Dates use YYYY-MM-DD or null. Replace the example ID with the returned project ID. Project status defaults to planned and also accepts active, on_hold, completed or cancelled. Task status defaults to todo and also accepts in_progress or done. Priority defaults to medium and also accepts low or high.

### Errors
```json
{"success":false,"error":{"code":"AUTH_REQUIRED","message":"Please log in."}}
```

400 invalid body, ID or reset link. 401 invalid credentials or missing session. 403 failed CSRF check. 404 unknown route or unavailable record, including another owner's record. 409 duplicate email or conflicting reference. 413 payload over 16 KB. 429 rate limited. 500 internal failure. 503 mail provider unavailable. Validation failures may include error.details.

## Task 5 · Account and workspace

| Method | Endpoint | Access | Result |
| --- | --- | --- | --- |
| GET | /api | Public | Service revision and route index |
| PATCH | /api/auth/me | Session | {"name":"New name"} returns the updated profile |
| DELETE | /api/auth/me | Session | {"password":"{{currentPassword}}"} closes an empty account only |
| GET | /api/dashboard | Session | Totals, progress and project choices |
| GET | /api/projects | Session | Project page |
| GET | /api/tasks | Session | Task page with optional project filter |
| GET | /api/projects/:id or /api/tasks/:id | Session | One owned record |
| POST | /api/projects or /api/tasks | Session | Created record (201) |
| PUT / PATCH | /api/projects/:id or /api/tasks/:id | Session | Replaced or edited record |
| DELETE | /api/projects/:id or /api/tasks/:id | Session | Deleted ID |
| POST | /api/sample | Session | Create examples only if no projects exist |

### List parameters

Use page (1 to 1000000, default 1), limit (1 to 50, default 10), search (up to 150 characters), and status. Search is a literal substring match against name or title and description. SQLite lower() folds ASCII letters. Results are newest ID first. Unknown fields, repeated parameters, unsupported filters and invalid numbers return 400.

Tasks also accept project_id, priority, and due. The due options are overdue (unfinished before today), today, upcoming (after today) and none (no date). Calendar boundaries use UTC. The interface calls todo Pending and done Completed. All supplied conditions apply together.

```http
GET /api/projects?search=launch&status=active&page=1&limit=10
GET /api/tasks?search=review&priority=high&status=todo&project_id=1&due=overdue&page=1&limit=5
```

A valid empty page returns 200. The data array is retained for existing clients. Clients must now follow pagination to see all pages.
```json
{"success":true,"data":[],"pagination":{"page":1,"limit":5,"total":0,"totalPages":0}}
```

GET /api/dashboard provides tasks, pending, active (in progress), completed, overdue, today, totalProjects, percent and projects. Each project summary includes id, name, completed and total. Progress is the rounded share of tasks marked done. Empty workspaces start at zero percent. Stats ignore list filters.

POST, PUT, PATCH and DELETE require the custom header described above. A missing or expired session returns 401. Account closure returns 403 on a failed password check and 409 when projects remain. Cross-account reads and edits return 404. Recovery requires a verified email provider and currently returns 503 on the public deployment.
