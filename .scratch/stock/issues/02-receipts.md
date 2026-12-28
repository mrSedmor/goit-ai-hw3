# 02: Receipts

**What to build:** An employee records a receipt with one or more products and opens it by its ID. The product list then shows the new stock balances. This ticket introduces documents and movements; issues will use the same ones. The details are in the spec: `.scratch/stock/spec.md`.

**Blocked by:** 01-products

**Status:** ready-for-agent

- [ ] `POST /receipts` records the receipt as a whole and responds with 201 and the document in the format of the spec.
- [ ] `GET /receipts/{id}` returns the same document. An unknown or malformed ID gives 404 `not_found`.
- [ ] The balances in `GET /products` and in the PATCH response are the sum of the product's movements and are not stored separately. Products without movements show 0.
- [ ] Sums of fractional quantities are exact, for example 0.1 + 0.2 = 0.3.
- [ ] The input rules of the spec for quantity and lines apply at their limits: 0.001, a fourth decimal place, fractional `pcs`, zero, a negative quantity, the maximum quantity, no lines, 100 and 101 lines.
- [ ] A receipt with the same product twice, or with a product that does not exist, gives 400 `invalid_request` and records nothing.
- [ ] The document number and the comment are optional, follow the length limits, and are `null` when missing or empty. Two receipts can have the same document number.
- [ ] The author is the employee of the session and the time comes from the server. The request cannot set either of them.
- [ ] After a product is renamed, its old receipts show the current name and SKU.
- [ ] Every new endpoint responds with 401 without a session.
- [ ] The README describes receipts, quantities and corrections by an opposite document, and advises how to act after a lost connection.
