# 04: Movement history

**What to build:** An employee sees the movements of one product, newest first and in pages, and who recorded each of them. The details are in the spec: `.scratch/stock/spec.md`.

**Blocked by:** 03-issues

**Status:** ready-for-agent

- [ ] `GET /products/{id}/movements` returns the receipts and issues of this product only. Each movement has the type, positive quantity, time, author, document ID, document number and comment, in the format of the spec.
- [ ] The order is by document ID, newest first, also when the clock moved back between two documents.
- [ ] A page has at most 50 movements. `nextBefore` leads to the next page through `?before=` and is `null` on the last page, also when the product has exactly 50 movements.
- [ ] Reading all pages gives every movement exactly once.
- [ ] A product without movements gives an empty list and `nextBefore: null`.
- [ ] An unknown or malformed product ID gives 404 `not_found`. A malformed `before` gives 400 `invalid_request`.
- [ ] A refused issue does not appear in the history.
- [ ] Movements recorded by an employee who was deactivated later still show the employee's username.
- [ ] The endpoint responds with 401 without a session.
- [ ] The README describes the history and its pages.
