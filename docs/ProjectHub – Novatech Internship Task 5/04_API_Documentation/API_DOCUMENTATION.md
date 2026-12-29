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
