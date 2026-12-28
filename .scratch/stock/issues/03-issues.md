# 03: Issues

**What to build:** An employee records an issue with one or more products and opens it by its ID. An issue for more than the stock balance is refused as a whole, with a list of every short product. The details are in the spec: `.scratch/stock/spec.md`.

**Blocked by:** 02-receipts

**Status:** ready-for-agent

- [ ] `POST /issues` records the issue as a whole, lowers the stock balances, and responds with 201 and the document. Its quantities are positive.
- [ ] `GET /issues/{id}` returns the same document.
- [ ] Issues follow the same input rules as receipts, through the same implementation.
- [ ] An issue of exactly the whole stock balance succeeds and leaves 0.
- [ ] If at least one product is short, the response is 409 `insufficient_stock`, and no stock balance changes.
- [ ] `error.details` lists every short product, and only those, as `{ productId, requested, available }` in the unit of the product. Other errors keep their format without `details`.
- [ ] The balance check and the inserts run in one transaction that takes the write lock at its start. Of two issues sent at once that together exceed the balance, exactly one succeeds.
- [ ] Receipts and issues share one sequence of IDs. A receipt requested as an issue gives 404, and so does the reverse.
- [ ] Every new endpoint responds with 401 without a session.
- [ ] The README describes issues and `insufficient_stock` with its `details`.
