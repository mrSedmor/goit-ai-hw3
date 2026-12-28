# 01: Products

**What to build:** An employee creates products, changes their name or SKU, and sees all of them in one list. Every product has a stock balance of 0 for now, because there are no documents yet. The details are in the spec: `.scratch/stock/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `POST /products` creates a product from a SKU, a name and a unit of measure, and responds with 201 and the product, including `balance: 0`.
- [ ] The input rules of the spec for SKU, name and unit apply at their limits. A broken rule gives 400 `invalid_request`.
- [ ] The SKU is stored and returned in upper case. A SKU that another product has, in any letter case, gives 409 `sku_taken` on creation and on change.
- [ ] Two products can have the same name.
- [ ] `PATCH /products/{id}` changes the name, the SKU or both, and responds with 200 and the product. Sending the product's own SKU succeeds.
- [ ] A PATCH with `unit`, or without both `sku` and `name`, gives 400 and changes nothing.
- [ ] A PATCH with an unknown or malformed ID gives 404 `not_found`.
- [ ] `GET /products` returns all products ordered by name with Ukrainian collation, then by SKU. A test covers Cyrillic names, including `і`, `ї`, `є` or `ґ` and mixed letter case.
- [ ] Every new endpoint responds with 401 without a session.
- [ ] The README describes the product endpoints, input rules and errors, and no longer says that there are no inventory endpoints.
