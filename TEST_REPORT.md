# ProjectHub evaluation report

December 24, 2026 · Novatech Task 3

## Local verification

Windows, Node.js 26.15.1, Express 4.22.3, SQLite via sqlite3 6.0.1, Newman 6.2.3 and a clean Microsoft Edge context. All writes used temporary SQLite files.

| Check | Passed | Failed |
|---|---:|---:|
| npm test | 16 | 0 |
| Postman full collection, two iterations | 50 requests, 100 assertions | 0 |
| Railway collection, local URL override | 4 requests, 4 assertions | 0 |

The browser displayed five projects and ten tasks. The forms created and replaced both resources, changed task status, and removed the test rows. The explorer returned 201 for both creates, 200 for GET, PUT, PATCH and DELETE, 404 for reads after deletion and 400 for a blank project name and invalid task ID. HTTP tests covered foreign keys, concurrent writes, protected samples, malformed JSON, validation and sanitized server errors.

The API reference, Postman JSON and test report downloaded successfully. The page loaded inside a test iframe and fit a 375-pixel viewport. No unexpected browser errors were observed. A test project survived a complete server restart. A repeated seed kept the same 15 sample records.

## Reproduce

Run npm test from the repository root. Start npm start on port 3000 with a dedicated DEMO_DB_PATH. In a second terminal run

~~~powershell
npx --yes newman@6.2.3 run postman/ProjectHub.postman_collection.json -n 2
npx --yes newman@6.2.3 run postman/Railway.postman_collection.json --env-var readOnlyUrl=http://localhost:3000
~~~

## Browser walkthrough

1. Create a fictional project. Choose View tasks and create a child task.
2. Edit each record and mark the task done. Reload to verify the changes.
3. Delete the task, then the project. Confirm each deleted ID returns 404 in the explorer.
4. Select Try invalid ID to view the structured 400 response.
5. Download the API reference and collection. The collection defaults to localhost.

These results describe local testing. Production evidence is recorded separately in the deployment deliverable.
