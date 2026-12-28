# 02: Create an employee from the command line

**What to build:** A server operator runs `employee:create` with a username, enters a password, and the employee is stored in the database. This adds the project's first table and migration. See "Schema", "Username and password" and "Employee commands" in the [spec](../spec.md).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The command creates an employee, reports it, and exits with 0; it also works on a new database and while the server is running
- [ ] Username rules apply: 3–32 characters from `a-z`, `0-9`, `.`, `_`, `-`; upper-case letters are stored in lower case
- [ ] Password rules apply: 12–128 characters, no rules about which characters
- [ ] A taken username (in any letter case), an invalid username and an invalid password each give a clear message and a non-zero exit code, and store nothing
- [ ] In a terminal the password is asked for twice and not shown; different entries are an error
- [ ] Without a terminal the password is read once from stdin, without the trailing line break
- [ ] The password is not accepted as an argument
- [ ] The database holds only a salted `scrypt` hash together with its parameters
- [ ] Tests cover the employee rules through the employees module's functions
- [ ] The README explains how to create the first employee and no longer says that the project has no tables
