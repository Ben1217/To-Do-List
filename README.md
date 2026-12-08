# To-do List

A to-do list app: a **NestJS** API with **GraphQL** (schema first) that stores its data with
**Prisma** in **SQLite**, and a **Next.js** website that does everything through that API.

![The dashboard in the light theme](docs/screenshot.png)

![My Tasks in the dark theme](docs/screenshot-dark.png)

The screenshots show demo data.

| Folder      | What it is                                                                      |
| ----------- | ------------------------------------------------------------------------------- |
| `backend/`  | NestJS 11 GraphQL API (Apollo Server 5), Prisma 7, SQLite                       |
| `frontend/` | Next.js 16 app (React 19) that calls the API with GraphQL queries and mutations |

## What you can do

- **Tasks** have a title, notes, a priority (low, medium, high), a status (pending, in
  progress, completed), a due date, a category and a list of steps. Only the title is required.
- **Pages:** a Dashboard, My Tasks, Today, Upcoming, Completed, Categories and Settings.
  - The Dashboard shows today's progress, counts of tasks to do, due today, overdue and
    completed, the tasks to focus on today and those coming up this week.
  - Today shows overdue tasks and tasks due today. Upcoming groups later tasks by day.
    Completed groups finished tasks by the day they were finished.
- **Search and filter** on My Tasks: search titles and notes, filter by status, priority,
  category and due date, and sort by your own order, due date, priority or newest first. The
  filters are kept in the address, so a filtered list can be bookmarked or shared.
- **Your own order:** drag a task by its handle (mouse, touch, or Space and the arrow keys),
  or use its Move up and Move down buttons.
- **Quick add** on the Dashboard, My Tasks and Today, plus a full form with every field.
- **Undo:** completing or deleting a task shows a message with an Undo button, which Ctrl+Z
  (⌘Z on a Mac) also presses. Deleting asks first.
- **Categories:** add, rename, recolour and delete them. Deleting a category keeps its tasks.
- **Templates:** save a task as a template, then start new tasks from it.
- **Settings**, saved in the browser: light, dark or the device's theme; day-first,
  month-first or year-first dates; and single-key keyboard shortcuts (N for a new task, / to
  search, ? to list the shortcuts), which can be turned off.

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

`db:deploy` also adds four starter categories: Personal, Work, Study and Shopping. On a
`dev.db` from an earlier version of this project, it turns the existing to-dos into tasks.

**2. Frontend**: the website runs at http://localhost:3000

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

| Variable       | Default                 | Purpose                                                                 |
| -------------- | ----------------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL` | `file:./dev.db`         | SQLite file, relative to `backend/`                                     |
| `PORT`         | `4000`                  | Port the API listens on                                                 |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated browser origins allowed to call the API                 |
| `NODE_ENV`     | (unset)                 | Set to `production` to turn off Apollo Sandbox and schema introspection |

`frontend/.env.local` (copy `frontend/.env.example`): `NEXT_PUBLIC_GRAPHQL_URL` is the API
endpoint, `http://localhost:4000/graphql` by default.

## The GraphQL API

The schema is split by feature, and these files are the source of truth:

- [`backend/src/task/task.graphql`](backend/src/task/task.graphql): tasks and their steps
- [`backend/src/category/category.graphql`](backend/src/category/category.graphql): categories
- [`backend/src/template/template.graphql`](backend/src/template/template.graphql): task templates
- [`backend/src/common/scalars.graphql`](backend/src/common/scalars.graphql): `DateTime` and
  `LocalDate`

| Operation                                       | What it does                                                         |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| `tasks`, `task(id)`                             | Tasks that are not deleted, in your own order; one task, or `null`   |
| `createTask`, `updateTask`                      | Add a task (with steps if you like), or change the fields you send   |
| `toggleTask`                                    | Complete an open task, or reopen a completed one                     |
| `deleteTask`, `restoreTask`                     | Delete a task, and bring it back (this is how Undo works)            |
| `reorderTasks(ids)`                             | Put tasks in the given order                                         |
| `addSubtask`, `updateSubtask`, `deleteSubtask`  | Add, rename, tick off or remove a step; each returns the whole task  |
| `categories`, `createCategory`, `updateCategory`, `deleteCategory` | List, add, rename or recolour, and delete categories |
| `taskTemplates`, `createTaskTemplate`, `deleteTaskTemplate` | List, save and delete templates                        |

While the backend runs without `NODE_ENV=production`, open http://localhost:4000/graphql in
a browser to explore the schema and run operations in Apollo Sandbox. Example operations:

```graphql
mutation { createTask(input: { title: "Buy milk", priority: HIGH, dueDate: "2026-12-24", subtasks: ["Oat milk", "Bread"] }) { id title status position } }
query    { tasks { id title status priority dueDate category { name } subtasks { title completed } } }
mutation { updateTask(id: 1, input: { status: IN_PROGRESS, dueDate: null }) { id status dueDate } }
mutation { toggleTask(id: 1) { id status completedAt } }
mutation { deleteTask(id: 1) { id } }
mutation { restoreTask(id: 1) { id title } }
mutation { createCategory(input: { name: "Garden", color: GREEN }) { id name color } }
```

Or from a terminal:

```bash
curl -X POST http://localhost:4000/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ tasks { id title status } }"}'
```

**Input rules**

- Text is trimmed. A task or step title is 1–200 characters, and notes are up to 2,000
  characters, with blank notes stored as `null`. A task has at most 50 steps.
- `dueDate` is a calendar day written `YYYY-MM-DD`, with no time or time zone, so a deadline
  never moves between time zones. Impossible days such as `2026-02-30` are rejected.
- `updateTask` changes only the fields you send. Sending `null` clears the notes, the due date
  or the category. A `null` title, status or priority, or an empty input, is rejected.
- `completedAt` follows the status: it is set when a task is completed and cleared when it is
  reopened.
- New tasks go to the top of your own order.
- A category id must belong to an existing category. Category names (1–40 characters) and
  template names (1–60 characters) must be unique, ignoring upper and lower case.
- A deleted task can be restored with `restoreTask` for at least 24 hours. Tasks deleted
  more than 24 hours earlier are removed for good the next time any task is deleted.
- Deleting a category keeps its tasks and templates, without a category.

**Errors** carry `extensions.code`: `BAD_REQUEST` for invalid input, `NOT_FOUND` for an id
that doesn't exist, and `CONFLICT` for a name that is already taken. Requests that don't fit
the schema get Apollo's own codes, such as `GRAPHQL_VALIDATION_FAILED` for an unknown field
and `BAD_USER_INPUT` for a variable of the wrong type. Unexpected errors are logged on the
server. The client only sees `INTERNAL_SERVER_ERROR`, with no stack trace or database details.

## How it's built

### Backend

```text
backend/
├── prisma/
│   ├── schema.prisma            # Category, Task, Subtask and TaskTemplate tables
│   └── migrations/              # committed SQL migrations
├── prisma.config.ts             # where the Prisma CLI finds the schema and the database
├── scripts/generate-typings.ts  # writes src/graphql.ts from the .graphql files
├── test/                        # e2e tests: GraphQL over HTTP
└── src/
    ├── main.ts                  # loads .env, enables CORS, starts the server
    ├── app.module.ts            # GraphQLModule: Apollo driver, schema first
    ├── graphql.ts               # TypeScript types generated from the schema
    ├── common/                  # shared scalars, input checks, error formatting
    ├── prisma/                  # global PrismaModule and PrismaService
    ├── task/                    # task.graphql, module, resolver, task and step services, input rules
    ├── category/                # category.graphql, module, resolver, service, input rules
    └── template/                # template.graphql, module, resolver, service, input rules
```

- **Schema first.** Each feature's `.graphql` file defines its part of the API, and
  `npm run generate:typings` regenerates `src/graphql.ts` from them. Each resolver implements
  the generated `IQuery` and `IMutation` operations it serves, so the compiler catches any
  drift between the schema and the code.
- **Module, resolver, service.** Resolvers only map operations to services. Services hold the
  rules and talk to Prisma. Input rules are pure functions with their own tests.
- **Stored values.** SQLite has no enum type, so status, priority and colour are stored as
  text. The schema declares the allowed values and the services check them again, in both
  directions. Due dates are stored as `YYYY-MM-DD` text.
- **Database changes.** Edit `prisma/schema.prisma`, then run
  `npm run prisma:migrate -- --name <change>` to create and apply a migration.

### Frontend

```text
frontend/src/
├── app/                 # one folder per page, the root layout and the "not found" page
├── components/
│   ├── shell/           # sidebar, mobile menu, keyboard shortcuts, page header and sections
│   ├── tasks/           # task rows and lists, the task dialog and its fields, steps, quick add, filters
│   ├── views/           # the content of each page
│   └── ui/              # buttons, dialogs, segmented controls, messages, empty and error states
├── state/               # WorkspaceProvider and its reducer: the loaded data and every change to it
├── lib/
│   ├── graphql.ts       # small fetch-based GraphQL client with readable errors
│   ├── api/             # the queries and mutations, checking the shape of every response
│   ├── task-filters.ts  # search, filters and sorting, and how they are written in the address
│   ├── task-views.ts    # which tasks each page shows, the counts and today's progress
│   ├── task-input.ts    # turns form input into API input
│   ├── reorder.ts       # moving a task within a filtered list
│   ├── dates.ts         # local calendar days and date formats
│   └── preferences.ts   # theme, date format and shortcuts, saved in localStorage
└── test/                # test data and a render helper
```

- **One request to start.** The app loads tasks, categories and templates in one GraphQL
  query, and every page works from that shared data. There is no mock data.
- **No GraphQL client library.** A small `fetch`-based client is enough, and every response is
  checked before the app uses it.
- **Quick actions feel instant.** Completing, deleting, reordering and ticking off steps update
  the screen at once. If the API refuses, the screen goes back and says why. Forms check their
  fields first, then wait for the API and show its message in the form if it refuses.
- **Reordering is saved safely.** Orders are saved one request at a time, so an older order can
  never overwrite a newer one, and only the tasks' positions change on screen, so a task added,
  edited or deleted while an order is saving stays as the user left it. If a save fails, the
  list goes back to the last order the API saved.
- **No request waits for ever.** The app gives up on the API after 15 seconds and says so.
- **Today** is the browser's local day, worked out after the page loads.
- **Keyboard and screen readers.** Everything can be done from the keyboard, including
  reordering, and focus stays on the Move button after a move. Ticking a task that then
  leaves the list moves focus to the next task's checkbox. While a message offers Undo,
  Ctrl+Z presses it, so undoing doesn't mean moving focus to the message. Messages close after
  8 seconds, but not while the pointer or focus is on them, and errors stay until dismissed.
  Messages, result counts and drag-and-drop moves are announced. Section headings read as,
  for example, "Due today, 2 tasks".
- **Design.** It follows the "Minimalism & Swiss" style from the UI/UX Pro Max design guidance:
  slate greys, one teal accent, red for overdue and destructive actions, amber for today,
  Plus Jakarta Sans, and Lucide icons. Text meets WCAG AA contrast (4.5:1) in both themes.
  On touch screens, fields, checkboxes and most buttons are at least 44px tall. Every target
  is at least 24 × 24px, WCAG's minimum: on narrow phones the Move up and Move down buttons
  stack at 32 × 24px to leave room for the title. Pages fit a 320px-wide screen without
  scrolling sideways, even with text at 200%, and a dialog scrolls as a whole when large text
  leaves it too little room. Animations are turned off when the system asks for reduced
  motion.

## Tests and checks

Backend, from `backend/`:

```bash
npm test           # unit tests: input rules, services, resolvers, error formatting
npm run test:cov   # the same, with coverage (fails under 80%)
npm run test:e2e   # GraphQL over HTTP against a fresh SQLite file (test/e2e.db)
npm run lint       # ESLint (applies safe auto-fixes)
npm run build
```

The e2e tests rebuild `test/e2e.db` from the migrations on every run and never touch
`dev.db`.

Frontend, from `frontend/`:

```bash
npm test               # Vitest and Testing Library: logic, hooks, and every page with the API mocked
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
- pagination on `tasks`, which currently returns every task, plus a query cost limit;
- `NODE_ENV=production`, to turn off Apollo Sandbox and introspection.

## Switching to MySQL

The brief allows MySQL or SQLite. SQLite was chosen so the project runs without a database
server. This outline of the changes for MySQL has not been tried in this repo:

1. In `backend/prisma/schema.prisma`, set `provider = "mysql"`. Prisma maps `String` to
   `VARCHAR(191)` on MySQL, so give the longer text columns explicit types:
   - `Task.description`, `TaskTemplate.description` and `TaskTemplate.subtasks`: `@db.Text`.
     Also remove `@default("[]")` from `TaskTemplate.subtasks`, because MySQL does not accept
     a plain default on a `TEXT` column. The template service always sets that column.
   - `Task.title`, `Subtask.title` and `TaskTemplate.title`: `@db.VarChar(200)`.
2. In `backend/`, run `npm install @prisma/adapter-mariadb` (Prisma's driver adapter for
   MySQL) and `npm uninstall @prisma/adapter-better-sqlite3`.
3. In `backend/src/prisma/prisma.service.ts`, replace `PrismaBetterSqlite3` with
   `PrismaMariaDb` from `@prisma/adapter-mariadb`, built from your MySQL connection settings.
4. Set `DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/todo"` in `backend/.env`. The
   Prisma CLI reads it.
5. Delete `backend/prisma/migrations/` (its SQL is SQLite-specific) and run
   `npm run prisma:migrate -- --name init`. The starter categories were added by the SQLite
   migration, so add them again if you want them.
6. Point the e2e test database in `backend/test/test-database.ts` at a separate, empty
   MySQL database.
