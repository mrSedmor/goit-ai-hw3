# 05: Logout and repeated login

**What to build:** An employee logs out with `POST /auth/logout`, and the old cookie stops working at once. Logging in again in the same browser replaces the previous session. See "Sessions" and "API" in the [spec](../spec.md).

**Blocked by:** 03 (Log in and see the current employee)

**Status:** ready-for-agent

- [ ] Logout gives 204, deletes the session's row and clears the cookie
- [ ] The old cookie gives 401 `unauthenticated` after logout, also for a second logout
- [ ] Logout without a valid session gives 401 `unauthenticated`
- [ ] Other sessions of the same employee keep working after logout
- [ ] A successful login that carries the cookie of an existing session deletes that session and creates a new one with a new token
- [ ] A failed login leaves the existing session working
