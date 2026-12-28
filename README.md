# ProjectHub | Novatech Tasks 3 and 4

[Open ProjectHub](https://projecthub-production-d6c80874.up.railway.app) · [API guide](https://projecthub-production-d6c80874.up.railway.app/api-docs) · [Health](https://projecthub-production-d6c80874.up.railway.app/api/health) · [Postman](https://projecthub-production-d6c80874.up.railway.app/postman)

ProjectHub combines the Task 3 project and task API with private accounts, persistent sessions and a responsive browser workspace. Create an account, try a sample project or create your own, add a task, and mark it done. Refresh to verify persistence. Sign out to end the session. The API explorer uses the same account. Visitors need no GitHub or Railway account.

**Recovery depends on Resend.** Without a verified sender and API key the service returns 503. Registration and login work independently. See [verification](TEST_REPORT.md).

[Download the Task 4 evidence package](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/ProjectHub-Task-4.zip) · [Testing report](TEST_REPORT.md)

## Run locally

Use Node.js 22 and npm. Run `npm ci`, copy .env.example to .env, then `npm start` or `npm run dev`. Open http://localhost:3000. No frontend build is required. The sqlite3 install script needs a prebuilt native binary or a working Python and C++ node-gyp toolchain. Run `npm test` for isolated integration tests. Run `npm audit --omit=dev` to check runtime dependencies.

## Architecture

Express serves public/ and the JSON API from one origin. src/routes and src/middleware enforce browser and API access. Controllers validate input through src/validators. Repositories bind SQL parameters and filter by session user. src/config/database.js initializes src/database/schema.sql before listening. SQLite holds users, sessions, resets, projects and tasks. Projects reference users and tasks inherit ownership from their parent. Deleting a project cascades to its tasks.

Use a fresh AUTH_DB_PATH. The original Task 3 demo and legacy files remain separate. The initializer refuses an unowned projects table. Back up the volume before migrations. The Task 3 fallback is commit 81a7359 and its original demo database. Never expose the private database through the old service.

## Deployment and recovery

Railway uses one service with one persistent volume mounted at /data, AUTH_DB_PATH=/data/private-v1.sqlite, NODE_ENV=production and APP_ORIGIN=https://projecthub-production-d6c80874.up.railway.app. Railway supplies PORT. The start command is npm start and the readiness route is /api/health. Keep the service behind Railway's HTTPS proxy. Use one replica. Configure RESEND_API_KEY and MAIL_FROM in Railway Variables with a verified sender, then deploy and test with an inbox you control. Never commit .env or email links.

## Postman and tests

Import postman/Railway.postman_collection.json for production or ProjectHub.postman_collection.json for local use. Enable cookies, run in order with a clean environment, and use a disposable account. The suite generates unique signup data and deletes its projects and tasks. The account remains. Optional private environment values are testEmail, testPassword, recoveryEmail, resetToken and newPassword. Run recovery requests individually with a real inbox. Avoid exporting sensitive values. Anonymous Task 3 writes now require authentication and a CSRF header.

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
