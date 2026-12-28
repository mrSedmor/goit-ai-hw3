# Stock

Status: ready-for-agent

## Problem Statement

Employees can log in to the inventory API, but the API does not know what is in the shop. Nobody can see which products the shop keeps, how much of each is in stock, how a stock balance came about, or who recorded a change. Nothing stops an employee from taking more goods off the books than the shop has.

## Solution

The API keeps a list of products. Employees record goods coming in with receipts and goods leaving with issues. Each document covers one or more products and is recorded as a whole or not at all.

Every employee can see the current stock balance of all products and the movement history of one product, including who recorded each movement. An issue for more than the shop has is refused, with a list of what is missing. Documents never change; a mistake is corrected by a new document.

## User Stories

### Products

1. As an employee, I want to create a product with a name, a SKU and a unit of measure, so that the shop can keep track of it.
2. As an employee, I want a new product to start with a stock balance of zero, so that stock appears only through documents.
3. As an employee, I want a SKU that is already taken to be refused, so that one product is not listed twice.
4. As an employee, I want SKUs that differ only in letter case to count as the same SKU, so that `ab-1` and `AB-1` do not become two products.
5. As an employee, I want SKUs limited to Latin letters, digits and a few signs, so that look-alike Cyrillic letters do not create a second product.
6. As an employee, I want to choose the unit of measure from a fixed list, so that the same unit is not written in several ways.
7. As an employee, I want two products to be able to have the same name, so that I can keep variants that differ only by SKU.
8. As an employee, I want to change the name of a product, so that I can fix a typing mistake.
9. As an employee, I want to change the SKU of a product, so that I can fix a wrong code without losing the history.
10. As an employee, I want an attempt to change the unit of measure to be refused, so that recorded quantities keep their meaning.

### Stock balances

11. As an employee, I want to see all products with their current stock balances in one list, so that I know what the shop has.
12. As an employee, I want products with a zero stock balance to be in the list, so that I see what has run out.
13. As an employee, I want the list ordered by name, so that I can find a product quickly.

### Receipts

14. As an employee, I want to record a receipt with several products, so that one delivery note is one document.
15. As an employee, I want a receipt to raise the stock balance of each of its products, so that the balances match the shelves.
16. As an employee, I want to enter opening stock as a receipt, so that I can start with the goods the shop already has.
17. As an employee, I want to record a surplus found during a stock count as a receipt, so that the balance matches the count.

### Issues

18. As an employee, I want to record an issue with several products, so that one write-off act is one document.
19. As an employee, I want an issue to lower the stock balance of each of its products, so that the balances match the shelves.
20. As an employee, I want to use an issue for a sale, damage or a shortage, so that there is one way to record goods leaving.
21. As an employee, I want to issue exactly the whole stock balance, so that I can bring a product to zero.
22. As an employee, I want an issue for more than the stock balance to be refused, so that a stock balance is never negative.
23. As an employee, I want an issue to be refused as a whole when only one of its products is short, so that no document is half recorded.
24. As an employee, I want a refused issue to list every short product with the requested and available quantity, so that I can fix the document in one go.
25. As an employee, I want the rule to hold when two employees issue the same product at once, so that together we cannot take more than there is.

### Documents

26. As an employee, I want to enter fractional quantities of goods sold by weight, volume or length, so that I can record 1.25 kg.
27. As an employee, I want fractional quantities of piece goods to be refused, so that a typing mistake does not leave half a piece in stock.
28. As an employee, I want zero and negative quantities to be refused, so that a receipt cannot lower a stock balance and an issue cannot raise it.
29. As an employee, I want a document that names the same product twice to be refused, so that I notice the mistake.
30. As an employee, I want to add the document number from the paper, so that I can match the record with the paper.
31. As an employee, I want to leave the document number out, so that I can record a correction or opening stock that has no paper.
32. As an employee, I want to record two documents with the same document number, so that the numbering of different suppliers does not block me.
33. As an employee, I want to add a comment to a document, so that others see the reason, the supplier or which document it corrects.
34. As an employee, I want to open a document by its ID, so that I see all of its products together.
35. As an employee, I want to correct a mistake with a new opposite document, so that both the mistake and the correction stay visible.
36. As a shop owner, I want recorded documents to be impossible to change or delete, so that the history can be trusted.

### Movement history

37. As an employee, I want to see the movements of one product, newest first, so that I understand how its stock balance came about.
38. As an employee, I want each movement to show whether it was a receipt or an issue, the quantity and the time, so that I can follow the changes.
39. As an employee, I want each movement to show who recorded it, so that I know whom to ask.
40. As an employee, I want each movement to show the document ID, the document number and the comment, so that I can find the document and the reason.
41. As an employee, I want a long history to come in pages, so that I can go back as far as I need.
42. As an employee, I want movements recorded by a deactivated employee to keep that employee's username, so that the history stays complete.

### Access

43. As a shop owner, I want all stock endpoints to require a session, so that strangers cannot see or change the stock.
44. As a shop owner, I want the author of a document to come from the session, so that nobody can record a document in the name of another employee.

## Implementation Decisions

### Modules

- A **products** feature: creating, changing and listing products, including their stock balances.
- A **documents** feature: recording and reading receipts and issues, and the movement history of a product. It owns the rule that a stock balance is never negative. Receipts and issues share one implementation and differ only in type.
- Both follow the existing feature structure: tables, domain functions and route handlers in the feature folder. The routes are registered after the auth guard.
- The error module gets two new codes and an optional `details` field.
- The author of a document is the current employee from the auth guard. The time of a document comes from the injected clock. A request cannot set either of them.
- No new dependencies.

### Data model

- **Products**: numeric ID, unique SKU, name, unit of measure.
- **Documents**: numeric ID, type (receipt or issue), optional document number, optional comment, author, time of recording. Receipts and issues share one sequence of IDs.
- **Movements**: one row for each product of a document, identified by document and product. The quantity is signed: positive for a receipt, negative for an issue.
- Quantities are stored as whole thousandths of the unit, so sums are exact.
- The stock balance is not stored. It is the sum of the product's movements, so it cannot differ from the history. The movements need an index that starts with the product.
- The migration is generated with the existing `drizzle-kit` script and is applied at startup like the others.

### Recording a document

- The balance check and all inserts run in one transaction that takes the write lock at its start (`immediate`). Two issues at the same time therefore cannot make a stock balance negative.
- Receipts need no balance check.
- There are no drafts, changes, deletions or idempotency keys.

### API contract

| Request                        | Body                                   | Success                               |
| ------------------------------ | -------------------------------------- | ------------------------------------- |
| `POST /products`               | `{ sku, name, unit }`                  | 201, the product                      |
| `GET /products`                |                                        | 200 `{ products: [...] }`             |
| `PATCH /products/{id}`         | `{ sku?, name? }`                      | 200, the product                      |
| `GET /products/{id}/movements` |                                        | 200 `{ movements: [...], nextBefore }` |
| `POST /receipts`               | `{ documentNumber?, comment?, lines }` | 201, the document                     |
| `POST /issues`                 | `{ documentNumber?, comment?, lines }` | 201, the document                     |
| `GET /receipts/{id}`           |                                        | 200, the document                     |
| `GET /issues/{id}`             |                                        | 200, the document                     |

- Product: `{ id, sku, name, unit, balance }`.
- Request line: `{ productId, quantity }`.
- Document: `{ id, documentNumber, comment, createdAt, employee: { id, username }, lines }`. Each line is `{ productId, sku, name, unit, quantity }`, with the current SKU and name of the product. Lines keep no guaranteed order.
- Movement: `{ type, quantity, createdAt, employee: { id, username }, documentId, documentNumber, comment }`. `type` is `receipt` or `issue`.
- Quantities in requests and responses are JSON numbers in the unit of the product, and always positive in documents and movements.
- Times are ISO 8601 strings in UTC.
- A missing document number or comment is `null` in responses.

### Input rules

- **SKU**: 1-32 characters from `A-Z`, `a-z`, `0-9`, `.`, `_`, `-` and `/`. Stored and returned in upper case.
- **Name**: 1-200 characters after trimming. It does not have to be unique.
- **Unit**: `pcs`, `kg`, `l` or `m`.
- **PATCH**: at least one of `sku` and `name`. A body with `unit` is refused, not ignored.
- **Quantity**: greater than 0 and at most 1,000,000. Whole numbers for `pcs`, at most three decimal places for the other units. More decimal places are refused, not rounded.
- **Lines**: 1-100, each product at most once.
- **Document number**: at most 64 characters after trimming. An empty value counts as missing.
- **Comment**: at most 500 characters after trimming. An empty value counts as missing.
- Characters are counted as code points, as for passwords.

### Errors

| Status and code          | When                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| 400 `invalid_request`    | A broken input rule, or a line with a product that does not exist                        |
| 401 `unauthenticated`    | No valid session                                                                         |
| 404 `not_found`          | An unknown or malformed ID in the path, or a document of the other type                  |
| 409 `sku_taken`          | Another product has this SKU                                                             |
| 409 `insufficient_stock` | At least one product of an issue is short                                                |

- `insufficient_stock` has `error.details`: a list of `{ productId, requested, available }` with every short product. No other error has `details`, so existing errors keep their exact format.
- A PATCH that sends the product's own SKU succeeds.

### Lists

- `GET /products` returns all products, without filters or pages. It is ordered by name with Ukrainian collation, then by SKU. SQLite does not order Cyrillic text correctly by itself, so the application sorts the list.
- The movement history has pages of 50, newest first. The order is the order of recording, that is, by document ID and not by time, so a changed computer clock cannot reorder it.
- `nextBefore` is the document ID to send as `?before=` for the next page, or `null` on the last page. A malformed `before` is an `invalid_request`.

### Documentation

- The README describes the endpoints, input rules and new errors, and no longer says that there are no inventory endpoints.
- The README advises: after a lost connection, check the movement history of a product before sending the document again.

## Testing Decisions

- A good test checks behavior that a client of the API can see: responses, and the state that later requests show. It does not query tables or call internal functions of the feature.
- There is one seam, agreed with the user: HTTP requests with `supertest` against the application from the existing test builder, with a new in-memory database and a controlled clock for each test. No new seams.
- Prior art: the auth route tests. Employees are created with the existing domain function, because the API has no endpoint for that. Sessions come from a real login.
- Both features are tested through this seam. Tests cover at least:
  - input rules at their limits, including 0.001, a fourth decimal place, fractional `pcs` and the maximum quantity;
  - exact sums of fractional quantities, for example 0.1 + 0.2 = 0.3;
  - an issue of the whole balance, an issue of more than the balance, and an issue where only some products are short: every short product is listed, and no balance or history changes;
  - two issues sent at once that together exceed the balance: exactly one succeeds;
  - SKU uniqueness regardless of letter case, on creation and on change;
  - the author from the session, also after the employee is deactivated;
  - the history order and the page boundary at 50 movements;
  - a receipt requested as an issue, and the reverse;
  - 401 without a session on every new endpoint.

## Out of Scope

- Several warehouses and transfers between them
- Changing, deleting or drafting documents
- Deleting or archiving products
- Idempotency keys or other protection against sending a document twice
- Backdated documents, and a separate field for the date on the paper
- Suppliers, prices, and a list of reasons for issues
- A list of all documents, and search or filters
- The stock balance after each movement in the history
- Different rights for different employees
- Units of measure other than the four listed, and conversion between units

## Further Notes

- **Duplicates are an accepted risk.** A client that repeats a request after a lost connection can record a document twice. The duplicate is visible in the history and is corrected by an opposite document.
- **A wrong receipt cannot always be reversed in full.** If part of the goods has already been issued, an opposite issue can take only what is still in stock.
- The terms are defined in `GLOSSARY.md`. No ADR was needed.
