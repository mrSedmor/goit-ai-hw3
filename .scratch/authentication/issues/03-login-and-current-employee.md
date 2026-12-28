# 03: Log in and see the current employee

**What to build:** An employee logs in with `POST /auth/login`, receives a session cookie, and with it can call protected endpoints. `GET /auth/me` shows who is logged in. Session time limits are not part of this ticket; they come with ticket 04. See "Sessions", "Cookie", "API" and "Logs" in the [spec](../spec.md).

**Blocked by:** 01 (Protected by default, with one error format), 02 (Create an employee from the command line)

**Status:** ready-for-agent

- [ ] A correct username, in any letter case, and password give 200 `{ id, username }` and the `session` cookie
- [ ] The cookie has `HttpOnly`, `SameSite=Strict`, `Path=/` and a `Max-Age` of 12 hours
- [ ] `COOKIE_SECURE` controls the `Secure` attribute, defaults to `true`, and any value except `true` and `false` stops the server from starting
- [ ] `GET /auth/me` gives 200 `{ id, username }` with a valid session and 401 `unauthenticated` with a missing or unknown cookie
- [ ] Route handlers behind the guard can read the current employee
- [ ] An unknown path gives 404 `not_found` with a valid session
- [ ] Malformed JSON, missing or non-string fields and a password over 128 characters give 400 `invalid_request`
- [ ] An unknown username and a wrong password give identical 401 `invalid_credentials` responses, and the hash computation runs in both cases
- [ ] An employee can have several sessions at once
- [ ] The database holds only the SHA-256 hash of the token
- [ ] Logs contain no session token (in the request or the response headers) and no password; a test proves it
- [ ] `cookie` is a direct dependency
- [ ] The README and the example environment file describe `COOKIE_SECURE` and the local HTTP setup, and the README no longer says that the project has no business logic
