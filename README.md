# inventory-api

Inventory API for a small shop. Employees can log in and keep the list of products. There are no receipts and issues yet, so every stock balance is 0.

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

A product is `{ id, sku, name, unit, balance }`, where `balance` is the stock balance. The list has all products, ordered by name in Ukrainian alphabetical order, then by SKU.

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
