# Employee authentication

Status: ready-for-agent

## Problem Statement

The inventory API has no authentication: anyone who can reach the server can call every endpoint. Before the API gets endpoints that read or change the inventory, only the shop's employees must be able to use it, and a new endpoint must not become public because someone forgot to protect it.

## Solution

Employees log in with a username and password and receive a session cookie. Every endpoint requires a valid session, except `GET /health` and `POST /auth/login`. A session ends at logout, after 60 minutes without recorded activity, or 12 hours after login, whichever comes first. An ended session cannot be used again.

There is no registration in the API. The person who runs the server creates employees, sets their passwords and deactivates them with command-line commands.

## User Stories

### Employee

1. As an employee, I want to log in with my username and password, so that I can work with the inventory.
2. As an employee, I want to type my username in any letter case, so that a capital letter does not stop me from logging in.
3. As an employee, I want to stay logged in while I work, so that I do not have to enter my password repeatedly during a shift.
4. As an employee, I want my session to end after 60 minutes without activity, so that nobody can use a device I left unattended for long.
5. As an employee, I want my session to end at most 12 hours after login, so that a stolen cookie does not work indefinitely.
6. As an employee, I want to log out, so that nobody can continue under my name.
7. As an employee, I want my old cookie to stop working after logout, so that a copy of it is useless.
8. As an employee, I want to be logged in on several devices at once, so that I can use both a phone and a computer.
9. As an employee, I want logout to end only the current session, so that my other devices stay logged in.
10. As an employee, I want a new login in the same browser to replace the previous session, so that no forgotten session remains active.
11. As an employee, I want a failed login to leave my current session intact, so that a typing mistake does not log me out.
12. As an employee, I want to use a long passphrase without rules about digits or symbols, so that I can choose a password I remember.

### API client

13. As an API client, I want to ask who is logged in, so that I can show the current employee or the login form.
14. As an API client, I want a 401 with a stable error code when there is no valid session, so that I can send the employee to the login form.
15. As an API client, I want failed login and missing session to have different error codes, so that I can show the right message.
16. As an API client, I want all errors in one JSON format, so that I can handle them in one place.
17. As a monitoring tool, I want to call `GET /health` without logging in, so that I can check that the server is running.

### Server operator

18. As a server operator, I want to create an employee from the command line, so that only a person with access to the server can grant access.
19. As a server operator, I want a clear error when a username is taken or invalid, or a password breaks the rules, so that I can correct it.
20. As a server operator, I want to enter a password without seeing it on the screen, so that people nearby cannot read it and it does not stay in the shell history.
21. As a server operator, I want to enter the password twice, so that a typing mistake does not lock the employee out.
22. As a server operator, I want to pass the password through stdin, so that I can use the commands in scripts.
23. As a server operator, I want to set a new password for an employee, so that an employee who forgot it can log in again.
24. As a server operator, I want a new password to end all sessions of that employee, so that anyone who knew the old password loses access.
25. As a server operator, I want to deactivate an employee, so that a person who left the shop loses access immediately.
26. As a server operator, I want the record of a deactivated employee to be kept, so that later inventory records can still refer to it.
27. As a server operator, I want the commands to work while the server is running, so that I do not have to interrupt other employees.
28. As a server operator, I want to turn off the `Secure` cookie attribute for local HTTP work, so that I can run the API without HTTPS.
29. As a server operator, I want the `Secure` attribute to be on by default, so that a missing setting does not weaken protection.
30. As a server operator, I want expired sessions to be removed from the database automatically, so that they do not accumulate.

### Shop owner and developer

31. As a shop owner, I want login failures not to reveal whether a username exists, so that an attacker cannot collect usernames.
32. As a shop owner, I want passwords and session tokens stored only as hashes, so that a leaked database does not give access.
33. As a shop owner, I want session cookies kept out of the logs, so that a person who reads the logs cannot take over a session.
34. As a developer, I want new endpoints to require authentication by default, so that I cannot expose one by accident.
35. As a developer, I want an endpoint to know which employee made the request, so that later features can use it.

## Implementation Decisions

### Access

- One authentication guard stands in front of all routes except the public ones. Public routes are registered before the guard; every other feature router is registered after it.
- The public routes are `GET /health` and `POST /auth/login`.
- An unknown path returns 401 without a valid session and 404 with one.
- The guard makes the current employee and session available to the route handlers.
- There are no roles. All employees have the same rights.

### Modules

- **Employees**: creates an employee, sets a password, deactivates an employee, and verifies credentials. It owns the username and password rules and password hashing.
- **Sessions**: creates a session, resolves a token to an employee, records activity, deletes a session, deletes all sessions of an employee, and deletes expired sessions. It owns the time limits.
- **Authentication routes and guard**: a thin HTTP layer over the two modules above.
- **Employee commands**: a thin command-line layer over the employees module.
- **Error handling**: one application-wide handler that produces the common error format.
- The application builder now also receives the database, a clock and the cookie setting. The clock exists so that tests can control time.
- The configuration gains `COOKIE_SECURE`.

### Schema

- `employees`: id, username (unique, stored in lower case), password hash, creation time, deactivation time (empty while the employee is active).
- `sessions`: token hash (unique), employee reference, creation time, last recorded activity time.
- These are the first tables of the project, so this feature adds the first migration.

### Username and password

- Username: 3–32 characters from `a-z`, `0-9`, `.`, `_`, `-`. Upper-case letters are converted to lower case, both when an employee is created and at login.
- Password: 12–128 characters, with no rules about which characters it contains.
- Passwords are hashed with `scrypt` from `node:crypto`, asynchronously, with a random salt per password. The stored value includes the parameters, so that they can be changed later.

### Sessions

- The session token is generated by a cryptographically secure random generator and has at least 256 bits. The cookie holds the token; the database holds only its SHA-256 hash.
- A session is invalid when at least 60 minutes have passed since the last *recorded* activity, or at least 12 hours since login. The server checks this on every request, whether or not the row still exists.
- Any request with a valid session counts as activity. It is recorded only when at least 5 minutes have passed since the previous record. The real inactivity limit is therefore between 55 and 60 minutes and never more than 60. This is intended.
- Recording activity never extends the 12-hour limit.
- Logout deletes the session's row. Setting a password and deactivating an employee delete all sessions of that employee, in the same transaction as the change itself.
- A successful login that carries the cookie of an existing session deletes that session. A failed login does not change it.
- Expired sessions are deleted when the server starts, after migrations and before it listens, and after each successful login. There is no background timer.
- The limits of 60 minutes, 5 minutes and 12 hours are constants in the code, not configuration.

### Cookie

- Name: `session`. Attributes: `HttpOnly`, `SameSite=Strict`, `Path=/`, `Max-Age` of 12 hours, and `Secure` depending on the configuration.
- Activity does not reissue the cookie. The server alone enforces the inactivity limit.
- `COOKIE_SECURE` accepts `true` or `false` and defaults to `true`. Any other value is a configuration error, and the server does not start. The README and the example environment file explain how to set it for local HTTP.
- The `cookie` package becomes a direct dependency to parse the request header. It is already installed as a dependency of Express.
- CORS stays off, and there is no separate CSRF token: clients are on the same site or are not browsers, and the cookie is `SameSite=Strict`.

### API

| Request             | Success                                       | Errors                                              |
| ------------------- | --------------------------------------------- | --------------------------------------------------- |
| `POST /auth/login`  | 200 `{ id, username }` and the session cookie | 400 `invalid_request`, 401 `invalid_credentials`    |
| `POST /auth/logout` | 204, session deleted, cookie cleared          | 401 `unauthenticated`                               |
| `GET /auth/me`      | 200 `{ id, username }`                        | 401 `unauthenticated`                               |

- Login accepts JSON `{ username, password }`. Malformed JSON, missing fields, non-string fields and a password over 128 characters return `invalid_request`. Other values that break the username or password rules return `invalid_credentials`, because no employee can have them.
- `invalid_credentials` is identical for an unknown username, a wrong password and a deactivated employee. The password hash computation also runs when the username is unknown, so that the response time does not reveal it.
- Logout without a valid session returns 401, as on any protected route.

### Errors

- Format: `{ "error": { "code": "...", "message": "..." } }`. Messages are in English.
- Codes: 400 `invalid_request`, 401 `invalid_credentials`, 401 `unauthenticated`, 404 `not_found`, 500 `internal_error`.
- Error responses contain no internal details. The cause of a 500 goes to the log.

### Employee commands

- `employee:create`, `employee:set-password` and `employee:deactivate` are npm scripts. Each takes the username as an argument and uses the same configuration and database as the server, including pending migrations.
- The password is never accepted as an argument. In a terminal, the command asks for it twice without showing it. Otherwise it reads it once from stdin, without the trailing line break.
- A command reports the result and exits with 0. On an error it prints a clear message and exits with a non-zero code.
- Setting the password of a deactivated employee does not reactivate them.

### Logs

- The `cookie` request header and the `set-cookie` response header are redacted. By default the request logger writes both.
- Passwords, tokens and hashes are never logged.

## Testing Decisions

- A good test checks behavior visible from outside: status codes, bodies, cookies, and whether a cookie still works. It does not check which internal functions were called.
- **Main seam: HTTP.** Tests send requests with `supertest` to the built application with a new in-memory database and a controlled clock. This is the seam the health endpoint test already uses.
- **Second seam: the functions of the employees module**, on which the commands stand. Tests call them to create, change and deactivate employees, then check the effect over HTTP where possible.
- The database is inspected directly only where the requirement is about stored data: logout and cleanup delete rows, and no plain token or password is stored.
- The startup cleanup is tested by calling the sessions function that the server calls at startup.
- Configuration tests cover `COOKIE_SECURE`, next to the existing configuration tests.
- Hidden password entry, argument parsing and the startup order are checked manually, not by automated tests.

Behavior to cover:

- Access: `GET /health` works without a session; protected and unknown paths return 401 without one; an unknown path returns 404 with one.
- Login: success and cookie attributes with `Secure` on and off; username in another letter case; invalid bodies; identical responses for an unknown username, a wrong password and a deactivated employee.
- Limits: a session works just before 60 minutes and fails at 60; activity prolongs it; activity within 5 minutes of the last record does not; a session with constant activity fails at 12 hours.
- Logout: the old cookie returns 401, the row is gone, and another session of the same employee still works.
- Repeated login replaces the session; a failed login keeps it.
- Setting a password and deactivating an employee end all their sessions and do not affect other employees.
- Employee rules: duplicate username in another letter case, invalid usernames, password length limits.
- Cleanup removes expired sessions and keeps valid ones.
- Logs contain neither the session token nor the password.

## Out of Scope

- Registration through the API
- Roles and permissions
- Limiting login attempts
- Changing a password through the API
- Reactivating an employee
- Ending all of one's own sessions at once, or listing sessions
- CORS and CSRF tokens
- HTTPS termination
- An employee's display name or email

## Further Notes

- Limiting login attempts is needed before the API is exposed to a network. By default the server listens only on `127.0.0.1`.
- The README needs updates: the new variable, the employee commands, how to create the first employee, and the statements that the project has no business logic and no tables.
- Terms are defined in `GLOSSARY.md`: Employee, Deactivated employee, Username, Session.
