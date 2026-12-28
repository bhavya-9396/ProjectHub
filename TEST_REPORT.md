# ProjectHub | Task 4

# Verification results

**28 December 2026 · Application 06487dd**

| Check | Observed result |
| --- | --- |
| Node integration suite | 33 passed, 0 failed, 0 skipped |
| Production Newman | 31 requests, 62 assertions, 0 failed |
| Optional recovery requests | 2 skipped in Newman |
| Runtime dependency audit | 0 known vulnerabilities reported |
| Local Chrome | Signup, login, CRUD, restart, logout and isolated reset passed |
| Production Chrome | Fresh desktop and mobile-sized views, signup, login, edit, status, refresh and logout passed |
| Production redeploy | Pre-existing cookie and task survived redeployment |
| Production isolation | Cookie flags verified, cross-account access denied, cascade confirmed |

## Coverage

Node tests cover signup validation, duplicate email, invalid credentials, session rotation, expiry, logout replay, bcrypt storage, reset expiry and reuse, CSRF, rate limiting, project and task CRUD, filtering, invalid input, concurrent updates, foreign keys and database failures. Recovery used a local mail capture. No delivery is inferred from this test.

## Findings and limitations

A 502 during deployment cleared after startup. The readiness path was set and verified in Railway. Direct GitHub linking failed on repository permissions. CLI deployment succeeded. The production recovery request returned 503 because credentials were absent. Real email delivery and the subsequent live password change remain blocked. No email or successful production reset screenshot is included.

The screenshots directory contains live browser captures. The status capture shows the CLI's recorded output. The test accounts are disposable. No production secrets or cookies are included.
