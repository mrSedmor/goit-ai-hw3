# 06: Set a password and deactivate an employee

**What to build:** A server operator restores access with `employee:set-password` and takes it away with `employee:deactivate`. Both end all sessions of the employee at once, also while the server is running. See "Employee commands" and "Sessions" in the [spec](../spec.md).

**Blocked by:** 03 (Log in and see the current employee)

**Status:** ready-for-agent

- [ ] After `employee:set-password` the new password works, the old one does not, and all earlier sessions of the employee give 401
- [ ] The password is entered in the same way and follows the same rules as in `employee:create`
- [ ] After `employee:deactivate` all sessions of the employee give 401, and login gives the same `invalid_credentials` response as a wrong password
- [ ] The record of a deactivated employee is kept, and their username stays taken
- [ ] Setting the password of a deactivated employee does not reactivate them
- [ ] Each change and the deletion of sessions happen in one transaction
- [ ] Sessions of other employees keep working
- [ ] An unknown username gives a clear message and a non-zero exit code
- [ ] Tests change employees through the employees module's functions and check the effect over HTTP
- [ ] The README describes both commands
