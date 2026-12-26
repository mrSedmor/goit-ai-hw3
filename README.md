# inventory-api

Inventory API for a small shop. For now it is a skeleton without business logic.

## Requirements

Node 24 or later.

## Getting started

```sh
npm install
npm start
```

Then open <http://127.0.0.1:3000/health>. It responds with `{ "status": "ok" }`.

## Configuration

The defaults work without any setup. To change them, copy `.env.example` to `.env` and edit it.

| Variable        | Default               | Meaning                 |
| --------------- | --------------------- | ----------------------- |
| `PORT`          | `3000`                | Port to listen on       |
| `HOST`          | `127.0.0.1`           | Address to listen on    |
| `DATABASE_PATH` | `./data/inventory.db` | Path to the SQLite file |

## Commands

| Command               | What it does                            |
| --------------------- | --------------------------------------- |
| `npm start`           | Start the server                        |
| `npm run dev`         | Start the server and restart on changes |
| `npm test`            | Run the tests                           |
| `npm run typecheck`   | Check types                             |
| `npm run lint`        | Check code style                        |
| `npm run format`      | Fix code style                          |
| `npm run db:generate` | Generate a migration from the tables    |

Node runs the TypeScript files directly, without a build step and without type checks.

## Structure

Each feature has its own folder in `src/features/`, with its tests next to the code. A feature declares its tables in `<feature>.table.ts`.

## Migrations

Migrations are stored in `drizzle/` and applied when the server starts. If a migration fails, the server does not start.

`npm run db:generate` fails while there are no `*.table.ts` files. This is expected until the first table is added.
