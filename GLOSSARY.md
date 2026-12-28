# Inventory

The inventory of a small shop and the people who work with it.

## Language

**Employee**:
A person who works with the shop's inventory and signs in to do so. All employees have the same rights.
_Avoid_: User, account, warehouse worker

**Deactivated employee**:
An employee who can no longer sign in and has no sessions. The employee's record is kept.
_Avoid_: Deleted employee, blocked employee, disabled employee

**Username**:
The unique name an employee signs in with. Letter case does not distinguish usernames.
_Avoid_: Login, email

**Session**:
A period of authenticated access that starts when an employee logs in. It ends at logout, after 60 minutes without recorded activity, or 12 hours after login, whichever comes first. An employee can have several sessions at once.
_Avoid_: Token, login
