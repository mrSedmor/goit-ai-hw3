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

**Product**:
A kind of goods that the shop keeps track of, identified by its SKU and counted in one unit of measure.
_Avoid_: Item, good, article

**SKU**:
The unique code that an employee gives to a product. Letter case does not distinguish SKUs.
_Avoid_: Article, product code

**Unit of measure**:
The unit in which quantities of a product are counted. It never changes for a product.
_Avoid_: Measure, dimension

**Document**:
A receipt or an issue. It covers one or more products, makes one movement for each of them, and is recorded as a whole or not at all. It never changes after that: a mistake is corrected by a new document.
_Avoid_: Order, invoice, transaction

**Receipt**:
A document that records goods coming into the shop's stock for any reason, including delivery, opening stock and surplus.
_Avoid_: Purchase, delivery, income

**Issue**:
A document that records goods leaving the shop's stock for any reason, including sale, damage and shortage.
_Avoid_: Write-off, shipment, sale, expense

**Document number**:
The number on the paper that a document is based on, for example a supplier's delivery note or a write-off act.
_Avoid_: Document ID, external number

**Movement**:
A record that a document moved the stock balance of one product up or down by some quantity.
_Avoid_: Transaction, operation

**Stock balance**:
The quantity of a product that is in stock now. It is the result of all movements of the product and is never negative.
_Avoid_: Remainder, inventory level
