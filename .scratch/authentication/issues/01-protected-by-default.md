# 01: Protected by default, with one error format

**What to build:** Every endpoint requires authentication unless it is explicitly public. `GET /health` keeps working for anyone; any other request is refused with a 401. All errors have the common JSON format. There is no way to log in yet, so nothing except the health endpoint is reachable. See "Access" and "Errors" in the [spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `GET /health` responds with 200 and `{ "status": "ok" }` without a session
- [ ] Any other path, known or unknown, responds with 401 `unauthenticated`
- [ ] A router registered after the guard is protected without any extra code in that router; a test proves it
- [ ] Every error has the format `{ "error": { "code", "message" } }` with an English message
- [ ] An unexpected error responds with 500 `internal_error` without internal details, and its cause is logged
