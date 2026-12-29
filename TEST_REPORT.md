# ProjectHub · Task 5 verification

The Node suite passed 38 tests with zero failures. A local Chrome walkthrough verified signup, login, profile editing, project and task CRUD, scoped search, filtered pagination, refresh and server restart persistence, loading, validation, responsive layouts and logout. Separate users were denied access to each other's records. Password recovery uses isolated mail capture in tests. Live delivery requires provider configuration.

See the [submission folder](https://github.com/bhavya-9396/ProjectHub/tree/main/docs) for the production evidence and test case matrix.

## Production checks

Railway served application commit 6fb41fbf203caf706f0ab1bee06633ea8214c602. A private Chrome session verified CRUD, filters, profile, pagination, anonymous redirects and cross-account denials. The committed 62-scenario matrix records 61 passes and one failed delivery scenario. A later volume check preserved an active session and task across redeployment. The 34 Newman requests passed 68 assertions. The production recovery POST returned 503 and inbox redemption remains unverified.

[Full testing report](https://raw.githubusercontent.com/bhavya-9396/ProjectHub/main/docs/ProjectHub%20%E2%80%93%20Novatech%20Internship%20Task%205/02_ProjectHub_Testing_Report.pdf)
