# ProjectHub API reference

Use `http://localhost:3000` for development and `https://projecthub-production-d6c80874.up.railway.app` for the Railway demo. Append the paths below directly. No token is required. Use JSON request bodies with `Content-Type: application/json`. Use fictional entries only. The public demo is shared. Use GET /api to identify protected rows in samples. Create your own rows to test edits. The demo uses a dedicated SQLite file. Each task references one project via project_id. Deleting the project also removes its tasks.

## Routes

| Method | Path | Input | Response |
|---|---|---|---|
| GET | / | None | 200 dashboard |
| GET | /api-docs | None | 200 interactive explorer |
| GET | /documentation | None | 200 Markdown attachment |
| GET | /report | None | 200 test report attachment |
| GET | /assets/ProjectHub-Task-3.zip | None | 200 evaluation PDFs and screenshots |
| GET | /api | None | 200 JSON route index |
| GET | /postman | None | 200 Postman JSON attachment |
| GET | /api/health | None | 200 service name and status |
| GET | /api/projects | None | 200 project array |
| POST | /api/projects | Project with name | 201 saved project |
| GET | /api/projects/:id | Project ID | 200 project |
| PUT | /api/projects/:id | All project fields | 200 saved project |
| PATCH | /api/projects/:id | At least one project field | 200 saved project |
| DELETE | /api/projects/:id | Project ID | 200 deleted ID, related tasks removed |
| GET | /api/tasks | Optional ?project_id=1 | 200 task array |
| POST | /api/tasks | Task with project_id and title | 201 saved task |
| GET | /api/tasks/:id | Task ID | 200 task |
| PUT | /api/tasks/:id | All task fields | 200 saved task |
| PATCH | /api/tasks/:id | At least one task field | 200 saved task |
| DELETE | /api/tasks/:id | Task ID | 200 deleted ID |

## Data contract

JSON API successes contain `success: true` and `data`. Writes also return a message. Lists are ordered by ascending ID. A valid project filter with no matching tasks returns an empty array. Every saved record includes the read-only fields `id`, `created_at` and `updated_at` (SQLite UTC timestamps). Only send the editable fields below.

| Resource | Field | Rule |
|---|---|---|
| Project | name | Required nonblank string up to 120 characters |
| Project | status | planned (default), active, on_hold, completed, cancelled |
| Task | project_id | Required positive JSON integer referencing an existing project |
| Task | title | Required nonblank string up to 160 characters |
| Task | status | todo (default), in_progress, done |
| Task | priority | low, medium (default), high |
| Both | description | String up to 2,000 characters or null |
| Both | due_date | Valid YYYY-MM-DD date or null |

Strings for names, titles and descriptions are trimmed. Names and titles may repeat. Use positive safe integers without leading zeros in paths and filters. Omitted descriptions and dates default to null on creation. Include both fields on PUT, even when null. PATCH preserves omitted fields. Changing project_id moves a task.

## Local walkthrough in PowerShell

Run `npm start` in a separate terminal with a disposable database. The following commands use returned IDs. Run in order and stop on error.

```powershell
$ErrorActionPreference = 'Stop'
$api = 'http://localhost:3000/api'
$json = 'application/json'
$p = (Invoke-RestMethod "$api/projects" -Method Post -ContentType $json -Body '{"name":"Demo"}').data
Invoke-RestMethod "$api/projects"
Invoke-RestMethod "$api/projects/$($p.id)" -Method Patch -ContentType $json -Body '{"status":"active"}'
Invoke-RestMethod "$api/projects/$($p.id)"
$body = @{ project_id = $p.id; title = 'Review' } | ConvertTo-Json
$t = (Invoke-RestMethod "$api/tasks" -Method Post -ContentType $json -Body $body).data
Invoke-RestMethod "$api/tasks?project_id=$($p.id)"
$replacement = @{ project_id = $p.id; title = 'Review'; status = 'done'; priority = 'high'; description = $null; due_date = $null } | ConvertTo-Json
Invoke-RestMethod "$api/tasks/$($t.id)" -Method Put -ContentType $json -Body $replacement
Invoke-RestMethod "$api/tasks/$($t.id)"
Invoke-RestMethod "$api/tasks/$($t.id)" -Method Delete
Invoke-RestMethod "$api/projects/$($p.id)" -Method Delete
```

A subsequent GET using either deleted ID should return 404. Example task deletion response for ID 1 follows.

```json
{"success":true,"data":{"id":1},"message":"Task deleted."}
```

## Errors

| HTTP | Code | Meaning |
|---|---|---|
| 400 | VALIDATION_ERROR | Invalid input, ID, filter or unsupported field |
| 400 | INVALID_JSON | Malformed JSON |
| 404 | PROJECT_NOT_FOUND | Missing project, including a task's proposed parent |
| 404 | TASK_NOT_FOUND | Missing task |
| 404 | ROUTE_NOT_FOUND | Unknown route or unsupported method |
| 409 | FOREIGN_KEY_CONSTRAINT | Parent disappeared during a write |
| 409 | SAMPLE_READ_ONLY | Write attempted on a protected sample |
| 413 | INVALID_REQUEST | JSON body exceeds 16 KB |
| 429 | RATE_LIMIT | More than 120 writes per minute across the demo |
| 500 | INTERNAL_SERVER_ERROR | Unexpected server failure |

Example for POST /api/projects with `{"name":" "}`

```json
{"success":false,"error":{"code":"VALIDATION_ERROR","message":"One or more fields are invalid.","details":[{"field":"name","message":"Must not be empty."}]}}
```

See the [README](README.md) for model definitions, installation and the complete Postman workflow.
