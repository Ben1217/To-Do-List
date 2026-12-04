# To-do List

A to-do list API built with **NestJS** and **GraphQL** (schema first), storing data with
**Prisma** in **SQLite**. A small **Next.js** UI lists, adds, edits, ticks off and deletes
to-dos through the API.

![The to-do list UI](docs/screenshot.png)

| Folder      | What it is                                                                       |
| ----------- | -------------------------------------------------------------------------------- |
| `backend/`  | NestJS 11 GraphQL API (Apollo Server 5), Prisma 7, SQLite                        |
| `frontend/` | Next.js 16 app (React 19) that calls the API with GraphQL queries and mutations  |

## Requirements

- Node.js 20.19+, 22.12+ or 24+, and npm.
- Nothing else. SQLite is a single file, created during setup.

## Quick start

Run the backend and the frontend in two terminals.

**1. Backend**: the API runs at http://localhost:4000/graphql

```bash
cd backend
npm install            # also generates the Prisma client
cp .env.example .env   # optional; the same defaults are built in
npm run db:deploy      # creates dev.db from the committed migrations
npm run start:dev
```

**2. Frontend**: the UI runs at http://localhost:3000

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 in a browser.

If every API request fails with `Internal server error`, the database tables are missing.
Run `npm run db:deploy` in `backend/`. The server log shows the underlying error.

### Configuration

`backend/.env` (see `backend/.env.example`):

| Variable       | Default                 | Purpose                                                   |
| -------------- | ----------------------- | --------------------------------------------------------- |
| `DATABASE_URL` | `file:./dev.db`         | SQLite file, relative to `backend/`                       |
| `PORT`         | `4000`                  | Port the API listens on                                   |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated browser origins allowed to call the API   |
| `NODE_ENV`     | (unset)                 | Set to `production` to turn off Apollo Sandbox and schema introspection |

`frontend/.env.local` (copy `frontend/.env.example`): `NEXT_PUBLIC_GRAPHQL_URL` is the API
endpoint, `http://localhost:4000/graphql` by default.

## The GraphQL API

The schema lives in [`backend/src/todo/todo.graphql`](backend/src/todo/todo.graphql):

```graphql
type Todo {
  id: Int!
  title: String!
  description: String
  completed: Boolean!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Query {
  todos: [Todo!]!          # newest first
  todo(id: Int!): Todo     # null when no to-do has that id
}

type Mutation {
  createTodo(input: CreateTodoInput!): Todo!
  updateTodo(id: Int!, input: UpdateTodoInput!): Todo!
  deleteTodo(id: Int!): Todo!   # returns the deleted to-do
}
```

While the backend runs without `NODE_ENV=production`, open http://localhost:4000/graphql in
a browser to explore the schema and run operations in Apollo Sandbox. Example operations:

```graphql
mutation { createTodo(input: { title: "Buy milk", description: "2 litres" }) { id title completed } }
query    { todos { id title description completed createdAt } }
query    { todo(id: 1) { id title } }
mutation { updateTodo(id: 1, input: { completed: true }) { id completed updatedAt } }
mutation { deleteTodo(id: 1) { id title } }
```

Or from a terminal:

```bash
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ todos { id title completed } }"}'
```

**Input rules and errors**

- `title` is required: trimmed, 1–200 characters. `description` is optional: trimmed, up to
  1000 characters, and blank text is stored as `null`.
- `updateTodo` changes only the fields you send. Sending `description: null` clears the
  description. A `null` title, a `null` completed value or an empty input is rejected.
- Errors carry `extensions.code`: `BAD_REQUEST` for invalid input and `NOT_FOUND` when
  updating or deleting an id that doesn't exist. Unexpected errors are logged on the server.
  The client only sees `INTERNAL_SERVER_ERROR`, with no stack trace or database details.

## How it's built

### Backend

```text
backend/
├── prisma/
│   ├── schema.prisma            # the Todo table
│   └── migrations/              # committed SQL migrations
└── src/
    ├── main.ts                  # loads .env, enables CORS, starts the server
    ├── app.module.ts            # GraphQLModule: Apollo driver, schema first
    ├── graphql.ts               # TypeScript types generated from the schema
    ├── common/
    │   └── format-graphql-error.ts   # error codes; hides internal errors
    ├── prisma/                  # global PrismaModule and PrismaService
    └── todo/
        ├── todo.graphql         # the schema: the source of truth
        ├── todo.module.ts       # module
        ├── todo.resolver.ts     # resolver: maps queries and mutations to the service
        ├── todo.service.ts      # service: reads and writes through Prisma
        └── todo.validation.ts   # input rules, as pure functions
```

- **Schema first.** The API is defined in `todo.graphql`, and `npm run generate:typings`
  regenerates `src/graphql.ts` from it. The resolver implements the generated `IQuery` and
  `IMutation` interfaces, so the compiler catches any drift between the schema and the code.
- **Database changes.** Edit `prisma/schema.prisma`, then run
  `npm run prisma:migrate -- --name <change>` to create and apply a migration.

### Frontend

```text
frontend/src/
├── app/                # layout and the single page
├── components/         # TodoApp (state and API calls), TodoForm, TodoItem, TodoEditForm,
│                       # DeleteConfirmation
└── lib/
    ├── graphql.ts      # small fetch-based GraphQL client with readable errors
    ├── todos.ts        # the queries and mutations, with checks on what the API returns
    ├── todo-input.ts   # turns form input into API input (trimming, only changed fields)
    └── focus.ts        # keeps keyboard focus in place when controls or to-dos disappear
```

- Four operations don't need a GraphQL client library, so the UI sends them with `fetch`.
- The list updates from each mutation's response instead of refetching. If a to-do was
  already deleted elsewhere, the UI removes it from the list and says so.
- New to-dos can be added once the list has loaded. If loading fails, the page offers to
  try again.
- Deleting asks first, because it can't be undone. Keep is focused, and it sits where the
  Delete button was, so a double-click doesn't delete.
- Keyboard and screen reader use: after editing or cancelling, focus returns to the
  to-do's button. After a deletion it moves to the next to-do, or to the Title field
  when none are left. Changes to the remaining count are announced.
- Light and dark themes follow the system setting, with WCAG AA contrast in both. On touch
  screens, buttons and fields are 44px tall and checkboxes 24px.

## Tests and checks

Backend, from `backend/`:

```bash
npm test           # unit tests: validation, service, resolver, error formatting
npm run test:cov   # the same, with coverage (fails under 80%)
npm run test:e2e   # GraphQL over HTTP against a fresh SQLite file (test/e2e.db)
npm run lint       # ESLint (applies safe auto-fixes)
npm run build
```

The e2e tests rebuild `test/e2e.db` from the migrations on every run and never touch
`dev.db`.

Frontend, from `frontend/`:

```bash
npm test               # Vitest and Testing Library
npm run test:coverage  # the same, with coverage (fails under 80%)
npm run lint
npm run typecheck
npm run build
```

## Before running it anywhere but your own machine

This is built to run locally, as the brief asks. The API has no authentication, and it
listens on all network interfaces, so others on the same network can reach it. A public
deployment would also need:

- authentication, and rate limiting (for example `@nestjs/throttler`);
- pagination on `todos`, which currently returns every row, plus a query cost limit;
- `NODE_ENV=production`, to turn off Apollo Sandbox and introspection.

## Switching to MySQL

The brief allows MySQL or SQLite. SQLite was chosen so the project runs without a database
server. This outline of the changes for MySQL has not been tried in this repo:

1. In `backend/prisma/schema.prisma`, set `provider = "mysql"`. Then give the text columns
   explicit sizes, because Prisma maps `String` to `VARCHAR(191)` on MySQL:
   `title String @db.VarChar(200)` and `description String? @db.VarChar(1000)`.
2. In `backend/`, run `npm install @prisma/adapter-mariadb` (Prisma's driver adapter for
   MySQL) and `npm uninstall @prisma/adapter-better-sqlite3`.
3. In `backend/src/prisma/prisma.service.ts`, replace `PrismaBetterSqlite3` with
   `PrismaMariaDb` from `@prisma/adapter-mariadb`, built from your MySQL connection settings.
4. Set `DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/todo"` in `backend/.env`. The
   Prisma CLI reads it.
5. Delete `backend/prisma/migrations/` (its SQL is SQLite-specific) and run
   `npm run prisma:migrate -- --name init`.
6. Point the e2e test database in `backend/test/test-database.ts` at a separate, empty
   MySQL database.
