# 04: Session limits and cleanup

**What to build:** A session ends after 60 minutes without recorded activity or 12 hours after login, whichever comes first. Expired sessions are removed from the database automatically. See "Sessions" in the [spec](../spec.md).

**Blocked by:** 03 (Log in and see the current employee)

**Status:** ready-for-agent

- [ ] Tests control time through a clock passed to the application, without real waiting
- [ ] A session works just before 60 minutes since the last recorded activity and gives 401 `unauthenticated` at 60 minutes
- [ ] Any authenticated request counts as activity; it is recorded only when at least 5 minutes have passed since the previous record
- [ ] A request less than 5 minutes after the last record does not prolong the session
- [ ] A session with constant activity gives 401 at 12 hours after login
- [ ] An expired session is refused even while its row still exists
- [ ] Expired sessions are deleted after each successful login and at server startup, after migrations and before listening; valid sessions stay
- [ ] The three limits are constants in the code, not configuration
