# ProjectHub

ProjectHub is a REST API for managing projects and their tasks. This repository contains the backend for Internship Task 3; authentication, a React client, and deployment are intentionally out of scope.

## Requirements

- Node.js 20.17 or newer and npm
- Git
- Postman (for API testing)

## Install and run

From the repository root:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

The API starts at `http://localhost:3000`. To run without watch mode, use `npm start`.
The SQLite database and tables are created automatically when the server starts.

If PowerShell says `node` or `npm` is not recognized after installing Node.js in your user profile, refresh PATH for the current terminal:

```powershell
$env:Path = "$env:LOCALAPPDATA\Programs\nodejs;$env:Path"
node --version
npm --version
```

Then run the install and start commands above. This PATH change applies to the current terminal; reopening VS Code should load the saved user PATH.

Configuration in `.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DB_PATH` | `./data/projecthub.sqlite` | SQLite database file path |

`data/` is generated at runtime and the database file is excluded from Git.

## Project structure

```text
src/
  config/          SQLite connection and initialization
  controllers/     HTTP request/response handling
  database/        SQL schema
  middleware/      Not-found and centralized error handling
  repositories/    Parameterized database queries
  routes/          API route declarations
  utils/           Shared HTTP helpers
  validators/      Request body and parameter validation
  app.js           Express app configuration
  server.js        Database startup and HTTP listener
postman/
  ProjectHub.postman_collection.json
```

The separation keeps HTTP handling independent from SQL access, making the API easier to extend. Authentication can later be added as route middleware, while a frontend can consume these JSON endpoints without changing the backend structure.

## Database schema

The schema is defined in [`src/database/schema.sql`](src/database/schema.sql).

### `projects`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | INTEGER | Primary key, auto-increment |
| `name` | TEXT | Required, non-empty |
| `description` | TEXT | Optional |
| `status` | TEXT | `planned`, `active`, `on_hold`, `completed`, or `cancelled`; defaults to `planned` |
| `due_date` | TEXT | Optional `YYYY-MM-DD` |
| `created_at` | TEXT | Creation timestamp |
| `updated_at` | TEXT | Last update timestamp |

### `tasks`

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | INTEGER | Primary key, auto-increment |
| `project_id` | INTEGER | Required foreign key to `projects.id` |
| `title` | TEXT | Required, non-empty |
| `description` | TEXT | Optional |
| `status` | TEXT | `todo`, `in_progress`, or `done`; defaults to `todo` |
| `priority` | TEXT | `low`, `medium`, or `high`; defaults to `medium` |
| `due_date` | TEXT | Optional `YYYY-MM-DD` |
| `created_at` | TEXT | Creation timestamp |
| `updated_at` | TEXT | Last update timestamp |

One project may have many tasks. A task must belong to an existing project. Deleting a project cascades to its tasks. SQLite foreign-key enforcement is enabled when the database connection is initialized.

## API

All routes are prefixed with `/api`. Requests with a body use `Content-Type: application/json`. IDs must be positive integers. Dates use `YYYY-MM-DD` or `null` to clear an existing deadline. Unknown request fields are rejected.

| Method | Endpoint | Purpose | Success |
| --- | --- | --- | --- |
| `GET` | `/health` | Check API availability | `200` |
| `GET` | `/projects` | List projects | `200` |
| `POST` | `/projects` | Create project | `201` |
| `GET` | `/projects/:id` | Get a project | `200` |
| `PUT` | `/projects/:id` | Replace all editable fields | `200` |
| `PATCH` | `/projects/:id` | Update supplied fields | `200` |
| `DELETE` | `/projects/:id` | Delete project and its tasks | `200` |
| `GET` | `/tasks` | List tasks; optionally filter with `?project_id=1` | `200` |
| `POST` | `/tasks` | Create task | `201` |
| `GET` | `/tasks/:id` | Get a task | `200` |
| `PUT` | `/tasks/:id` | Replace all editable fields | `200` |
| `PATCH` | `/tasks/:id` | Update supplied fields | `200` |
| `DELETE` | `/tasks/:id` | Delete task | `200` |

`PUT` requires every editable field: for projects, `name`, `description`, `status`, and `due_date`; for tasks, `project_id`, `title`, `description`, `status`, `priority`, and `due_date`. Optional text and date fields may be `null`. `PATCH` accepts one or more editable fields.

### Example requests

Create a project:

```json
{
  "name": "Website refresh",
  "description": "Refresh the company website",
  "status": "active",
  "due_date": "2027-03-31"
}
```

Create a task:

```json
{
  "project_id": 1,
  "title": "Design landing page",
  "description": "Prepare the initial layout",
  "status": "todo",
  "priority": "high",
  "due_date": "2027-02-15"
}
```

Successful responses use a consistent envelope:

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Website refresh"
  }
}
```

Error responses use `success: false` and an `error` object containing a stable `code`, a human-readable `message`, and optional validation `details`. Common status codes are `400` for invalid input, `404` for missing routes or records, and `500` for unexpected server errors. A task referencing a nonexistent project returns `404`.

## Postman tests

1. Start the server with `npm run dev`.
2. In Postman, choose **Import** and select `postman/ProjectHub.postman_collection.json`.
3. Keep the collection's `baseUrl` variable at `http://localhost:3000`, or change it to match your local port.
4. Open the collection's **Run** view and run requests in their listed order. The collection saves generated project/task IDs and includes successful CRUD, invalid input, missing record, and cascade-delete assertions.

The collection is a sequential workflow because later requests use IDs created earlier in the run.

## Task 3 GitHub submission

After you have run the API and Postman checks, create a GitHub repository for this internship task. Then run these commands from the project root, replacing the URL and commit message details as needed:

```powershell
git status
git add .
git commit -m "Complete Task 3 REST API backend"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/ProjectHub.git
git push -u origin main
```

If `origin` is already configured, skip `git remote add origin ...`. Do not commit `.env`, `node_modules/`, or the generated SQLite database.
