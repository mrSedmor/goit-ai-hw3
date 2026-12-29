# inventory-api

Inventory API for a small shop. Employees can log in, keep the list of products and record receipts. There are no issues yet, so stock balances can only grow.

## Requirements

Node 24 or later.

## Getting started

```sh
npm install
npm start
```

Then open <http://127.0.0.1:3000/health>. It responds with `{ "status": "ok" }`.

## First employee

There is no registration in the API. Create employees from the command line, on the computer where the server runs:

```sh
npm run employee:create -- anna
```

The command asks for the password twice and does not show it. It uses the same configuration and database as the server. It also works before the first start of the server and while the server is running.

- Username: 3-32 characters from `a-z`, `0-9`, `.`, `_` and `-`. Upper-case letters are stored in lower case.
- Password: 12-128 characters, with no rules about which characters.

In a script, pass the password through stdin as UTF-8. A trailing line break is ignored:

```sh
npm run employee:create -- anna < password.txt
```

The password is not accepted as an argument, because arguments stay in the shell history.

## Change access of an employee

Set a new password, for example when an employee forgot the old one:

```sh
npm run employee:set-password -- anna
```

The command reads the password in the same way as `employee:create`, with the same rules.

Deactivate an employee who left the shop:

```sh
npm run employee:deactivate -- anna
```

A deactivated employee cannot log in. Their record is kept and their username stays taken. A new password does not reactivate them.

Both commands end all sessions of the employee at once, also while the server is running.

## Authentication

Every endpoint requires a session, except `GET /health` and `POST /auth/login`. A session ends after 60 minutes without activity or 12 hours after login, whichever comes first. Activity is recorded at most once in 5 minutes, so a session can end after 55 minutes without requests.

| Request             | Body                     | Success                                         |
| ------------------- | ------------------------ | ----------------------------------------------- |
| `POST /auth/login`  | `{ username, password }` | 200 `{ id, username }` and a `session` cookie   |
| `POST /auth/logout` |                          | 204, the session ends and the cookie is cleared |
| `GET /auth/me`      |                          | 200 `{ id, username }`                          |

Logout ends only the current session. A successful login that sends the cookie of an existing session replaces that session.

Errors have the format `{ "error": { "code": "...", "message": "..." } }`.

### Local HTTP

By default the session cookie has the `Secure` attribute, so clients send it back only over HTTPS. Some clients make an exception for local addresses, others do not. If a login succeeds but the next request responds with 401 `unauthenticated`, set this in `.env` and restart the server:

```sh
COOKIE_SECURE=false
```

Use it only for local work. Without `Secure`, the cookie can travel over an unencrypted connection.

## Products

| Request                | Body                  | Success                   |
| ---------------------- | --------------------- | ------------------------- |
| `POST /products`       | `{ sku, name, unit }` | 201, the product          |
| `GET /products`        |                       | 200 `{ products: [...] }` |
| `PATCH /products/{id}` | `{ sku?, name? }`     | 200, the product          |

A product is `{ id, sku, name, unit, balance }`, where `balance` is the stock balance: the sum of all recorded quantities of the product. The list has all products, ordered by name in Ukrainian alphabetical order, then by SKU.

- SKU: 1-32 characters from `A-Z`, `a-z`, `0-9`, `.`, `_`, `-` and `/`. Lower-case letters are stored in upper case. Every product has its own SKU.
- Name: 1-200 characters. Spaces at the start and the end are removed. Several products can have the same name.
- Unit: `pcs`, `kg`, `l` or `m`. It cannot be changed.
- A change needs a SKU, a name or both. A change with `unit` is refused.

| Status and code       | When                                   |
| --------------------- | -------------------------------------- |
| 400 `invalid_request` | The body is malformed or breaks a rule |
| 401 `unauthenticated` | There is no valid session              |
| 404 `not_found`       | No product has this ID                 |
| 409 `sku_taken`       | Another product has this SKU           |

## Receipts

A receipt records goods that come into the stock for any reason, for example a delivery, opening stock or a surplus found during a stock count. It raises the stock balance of each of its products.

| Request              | Body                                   | Success          |
| -------------------- | -------------------------------------- | ---------------- |
| `POST /receipts`     | `{ documentNumber?, comment?, lines }` | 201, the receipt |
| `GET /receipts/{id}` |                                        | 200, the receipt |

A line in the request is `{ productId, quantity }`. A receipt is `{ id, documentNumber, comment, createdAt, employee: { id, username }, lines }`, and each of its lines is `{ productId, sku, name, unit, quantity }`.

- Lines: 1-100, each product at most once. Their order in responses is not guaranteed. They show the current SKU and name of the product.
- Quantity: a JSON number in the unit of the product, greater than 0 and at most 1,000,000. It is a whole number for `pcs` and has at most three decimal places for other units. More decimal places are refused, not rounded.
- Document number: the number on the paper, at most 64 characters. Several receipts can have the same number.
- Comment: at most 500 characters.
- Spaces at the start and the end of the document number and the comment are removed. Both are optional, and `null` in responses when missing or empty.
- The server sets the author (`employee`) and the time (`createdAt`, in UTC). The request cannot set them.

A receipt is recorded as a whole or not at all.

| Status and code       | When                                                                     |
| --------------------- | ------------------------------------------------------------------------ |
| 400 `invalid_request` | The body is malformed or breaks a rule, or a product does not exist      |
| 401 `unauthenticated` | There is no valid session                                                |
| 404 `not_found`       | No receipt has this ID                                                   |

### Corrections

A recorded document cannot be changed or deleted. Correct a mistake with a new opposite document: an issue takes back a wrong receipt, and a receipt takes back a wrong issue. Name the wrong document in the comment. Issues are not available yet, so for now only a quantity that is too small can be corrected, with one more receipt.

### After a lost connection

The API does not recognize repeated requests, so a receipt that is sent twice is recorded twice. If the connection is lost before the response arrives, check the stock balance of the products in `GET /products` first. Send the receipt again only if the balances have not changed.

## Configuration

The defaults work without any setup. To change them, copy `.env.example` to `.env` and edit it.

| Variable        | Default               | Meaning                                                          |
| --------------- | --------------------- | ---------------------------------------------------------------- |
| `PORT`          | `3000`                | Port to listen on                                                |
| `HOST`          | `127.0.0.1`           | Address to listen on                                             |
| `DATABASE_PATH` | `./data/inventory.db` | Path to the SQLite file                                          |
| `COOKIE_SECURE` | `true`                | `Secure` attribute of the session cookie, `true` or `false` only |

## Commands

| Command                                       | What it does                            |
| --------------------------------------------- | --------------------------------------- |
| `npm start`                                   | Start the server                        |
| `npm run dev`                                 | Start the server and restart on changes |
| `npm run employee:create -- <username>`       | Create an employee                      |
| `npm run employee:set-password -- <username>` | Set a new password                      |
| `npm run employee:deactivate -- <username>`   | Deactivate an employee                  |
| `npm test`                                    | Run the tests                           |
| `npm run typecheck`                           | Check types                             |
| `npm run lint`                                | Check code style                        |
| `npm run format`                              | Fix code style                          |
| `npm run db:generate`                         | Generate a migration from the tables    |

Node runs the TypeScript files directly, without a build step and without type checks.

## Structure

Each feature has its own folder in `src/features/`, with its tests next to the code. A feature declares its tables in `<feature>.table.ts`.

## Migrations

Migrations are stored in `drizzle/` and applied when the server or an employee command starts. If a migration fails, the server or the command stops with an error.
