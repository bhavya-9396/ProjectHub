# ProjectHub

ProjectHub is a REST API for managing projects, deadlines and tasks for Novatech Internship Task 3. It includes a browser guide and two related SQLite tables. The demo has no authentication. Keep private information out of it.

## Evaluate the API

No account or installation is required. Create a project, select View tasks and create a task. Edit your entries and delete the task before removing the project. The [interactive explorer](https://projecthub-production-d6c80874.up.railway.app/api-docs) supports live requests, including invalid inputs. Download the [API documentation](https://projecthub-production-d6c80874.up.railway.app/documentation) and [Postman collection](https://projecthub-production-d6c80874.up.railway.app/postman) directly. The [test report](https://projecthub-production-d6c80874.up.railway.app/report) is also available.

1. Open the [Railway guide](https://projecthub-production-d6c80874.up.railway.app/) or [JSON route index](https://projecthub-production-d6c80874.up.railway.app/api).
2. Read [projects](https://projecthub-production-d6c80874.up.railway.app/api/projects) and [tasks](https://projecthub-production-d6c80874.up.railway.app/api/tasks). An empty array is a successful query. The [health check](https://projecthub-production-d6c80874.up.railway.app/api/health) only checks the HTTP service.
3. Try an [invalid ID](https://projecthub-production-d6c80874.up.railway.app/api/tasks/0) for a 400 validation response. Run the full CRUD walkthrough locally using the [API reference](API_DOCUMENTATION.md) or the [Postman instructions](#postman-tests).

[Test results](TEST_REPORT.md) · [Current submission package with three PDFs and 16 screenshots](public/ProjectHub-Task-3.zip) · [Earlier Drive reports](https://drive.google.com/drive/folders/1zzzc2v_CJptzV54rYrskl1m4-J6tfI2E)

The backend uses Node.js, Express 4, dotenv and SQLite via sqlite3. Tests use the built-in Node test runner and fetch.

## Requirements

- Node.js 20.17 or newer and npm
- Git
- Postman (optional for collection testing)

## Install and run

From the repository root:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

The API starts at `http://localhost:3000`. To run without watch mode, use `npm start`.
The SQLite database and tables are created automatically when the server starts.
Startup applies the schema with CREATE IF NOT EXISTS. There is no separate migration command or automatic conversion of older table layouts.

### Railway deployment

The service runs `npm start` and listens on the platform's `PORT`. Use `/api/health` for liveness. The production origin is `https://projecthub-production-d6c80874.up.railway.app`.

The single Railway instance uses /data/projecthub-demo-v1.sqlite on the attached /data volume. The server uses a separate demo file and leaves the original DB_PATH database untouched. On first startup a transaction inserts five projects and ten tasks. The demo_samples table identifies protected rows by resource and ID and prevents duplicate seeding. All additional entries are public and shared. Writes to protected rows return 409. The demo allows 120 writes per minute across the instance (429 thereafter) and 16 KB JSON bodies.

### SQLite installation

Tested on Windows with Node.js 26.15.1 and npm 11.21.3. The sqlite3 driver requires Node.js 20.17 or newer. The project approves the install script for sqlite3@6.0.1. Keep dependency scripts enabled. The driver tries a prebuilt native binary first. If unavailable, a source build needs Python and a C++ toolchain (Visual Studio Build Tools with Desktop development with C++ on Windows). No separate SQLite server is required.

npm may warn about the driver's deprecated prebuild-install dependency. Check that the native module loads with `node -p "require('sqlite3').VERSION"`. If the binding is missing, run `npm rebuild sqlite3 --foreground-scripts` and check the build output.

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
| `DEMO_DB_PATH` | `./data/projecthub-demo-v1.sqlite` | SQLite database file path |

`data/` is generated at runtime and the database file is excluded from Git.

## Project structure

```text
public/            Dashboard, interactive documentation, CSS and browser JavaScript
API_DOCUMENTATION.md
TEST_REPORT.md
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
test/api.test.js   HTTP and SQLite integration tests
postman/
  ProjectHub.postman_collection.json
  Railway.postman_collection.json
  Railway.postman_collection.json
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

GET `/` serves the guide, GET `/api` returns the route index and GET `/postman` downloads the local collection. Prefix the paths in the table with `/api`. Requests with a body use `Content-Type: application/json`. IDs must be positive integers. Dates use `YYYY-MM-DD` or `null` to clear an existing deadline. Unknown request fields are rejected.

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

POST requires a nonblank project name (maximum 120 characters) or a nonblank task title (maximum 160) and a numeric project_id. Descriptions allow up to 2,000 characters. Names and titles may repeat. IDs must be safe integers without leading zeros.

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

Use the returned project ID in the task request. The example assumes ID 1.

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
    "name": "Website refresh",
    "description": "Refresh the company website",
    "status": "active",
    "due_date": "2027-03-31",
    "created_at": "2026-12-22 10:00:00",
    "updated_at": "2026-12-22 10:00:00"
  },
  "message": "Project created."
}
```

Error responses use `success: false` and an `error` object containing a stable `code`, a human-readable `message`, and optional validation `details`. Common status codes are `400` for invalid input, `404` for missing routes or records, and `500` for unexpected server errors. A task referencing a nonexistent project returns `404`.

If a project disappears between validation and a task write, the foreign-key conflict returns 409. A missing project lookup returns the following JSON with HTTP 404.

```json
{
  "success": false,
  "error": { "code": "PROJECT_NOT_FOUND", "message": "Project not found." }
}
```

## Automated tests

Run `npm test` from the repository root. The suite starts its own HTTP listener on an available port and creates a temporary SQLite file, overriding DB_PATH for the test process. It checks CRUD, persistence, validation, foreign keys, cascade deletion and error handling. It closes the server and removes the database afterward.

## Postman tests

For live checks, import [Railway.postman_collection.json](postman/Railway.postman_collection.json) with no environment selected. It uses its own `readOnlyUrl` and only sends GET requests. The following workflow uses the separate **local** collection, which modifies data.

1. Start the server with `npm run dev`.
2. In Postman, choose **Import** and select `postman/ProjectHub.postman_collection.json`.
3. Keep the collection's `baseUrl` variable at `http://localhost:3000`, or change it to match your local port.
4. Open the collection's **Run** view and run requests in their listed order. The collection saves generated project/task IDs and includes successful CRUD, invalid input, missing record, and cascade-delete assertions.

Run all 25 requests in order with no environment selected so environment variables cannot override collection IDs. Use the desktop app or desktop agent for localhost. Each completed run deletes its own records and checks missing IDs after deletion. An interrupted run can leave test rows. For an isolated run, set DEMO_DB_PATH to a separate file before starting the server.

With the server running, the same collection can be run twice from the command line using `npx --yes newman@6.2.3 run postman/ProjectHub.postman_collection.json -n 2`.

## GitHub repository and updates

This Task 3 project is published at [github.com/bhavya-9396/ProjectHub](https://github.com/bhavya-9396/ProjectHub).
After making and testing changes, publish them from the project root:

```powershell
git status
git add .
git commit -m "Describe your change"
git push origin main
```

The `origin` remote is already configured for this repository. Do not commit `.env`, `node_modules/`, or the generated SQLite database.
