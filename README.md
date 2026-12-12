# Tascade

A minimalist task manager with private accounts, projects and checklists.

- **Frontend:** HTML, CSS and vanilla JavaScript (no build step)
- **Backend:** Node.js and Express
- **Database:** MongoDB with Mongoose

Express serves both the pages and the API from one address.

## Getting started

You need Node.js 22.9 or newer and a MongoDB server. [DATABASE_SETUP.md](DATABASE_SETUP.md) covers local MongoDB and Atlas.

1. Install the dependencies:

   ```
   npm install
   ```

2. Copy `.env.example` to `.env`. In `.env`, set `SESSION_SECRET` to the output of:

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Start the app, then open http://localhost:4100:

   ```
   npm start
   ```

`npm run dev` does the same and restarts when a server file changes.

## Features

- **Accounts:** register, log in, log out, edit name and email, change password.
- **Tasks:** title, description, due date, priority, tags, project and checklist. Create, edit, duplicate, complete, reopen and delete.
- **Views:** Inbox, Today, Upcoming, Overdue, All tasks and one per project, each with search, sorting, a status filter and counters.
- **Bulk actions:** press **Select** to complete, reopen or delete several tasks.
- **Repeating tasks:** daily or weekly. Completing one creates the next.
- **Themes:** light, dark or system, saved to your profile.
- **Accessibility:** keyboard navigation, visible focus, screen reader announcements and support for reduced motion.

## Project structure

```
server.js             Reads the settings, connects to MongoDB, starts Express
src/app.js            Builds the Express app
src/config/           Database connection
src/models/           Mongoose schemas: User, Project, Task
src/routes/           URL to controller mapping
src/controllers/      Request handling
src/middleware/       Login check, CSRF, rate limiting, error handling
src/validation.js     Rules for every body, query string and ID
public/               The website
test/                 Automated tests
postman/              Postman collection
```

## How it works

### Due dates

A due date is a calendar day, not a moment in time. It is stored and sent as text, such as `"2026-03-08"`, and never converted between time zones, so it always shows the same day.

Only the user's device knows which day it is for them. For `today`, `upcoming` and `overdue`, the browser therefore sends its local date as `today=YYYY-MM-DD`:

| View | Contains |
| --- | --- |
| `today` | Due date equals `today`, finished or not |
| `upcoming` | Due date after `today`, unfinished only |
| `overdue` | Due date before `today`, unfinished only |

An open page checks the date every 30 seconds and refreshes the list after midnight.

### Identifiers

MongoDB stores each document's key as an ObjectId called `_id`. The API always calls it `id` and sends it as a 24-character string. Use it in URLs and in `projectId`. `_id` never appears in a response.

### Repeating tasks

The next task is due 1 or 7 days after the completed task's due date. Each occurrence can create only one successor, enforced by a unique database index. Reopening a task keeps its successor. To end a series, delete the next task or set Repeat to Never.

### Security

- Passwords are hashed with bcrypt. Sessions are stored in MongoDB and last 7 days.
- The session cookie is HTTP-only and SameSite=Lax, and also Secure when `NODE_ENV=production`. Production therefore needs HTTPS.
- Login creates a new session ID. Logout deletes the session. A password change logs out all other devices.
- After 20 failed password checks, or 20 registration attempts, in 15 minutes, an IP address gets a 429 response. Counts are kept in memory, so they reset on restart.

## API

Every route starts with `/api` and uses JSON. All routes need a login, except `csrf`, `register` and `login`.

**CSRF token:** every POST, PATCH and DELETE needs an `X-CSRF-Token` header. Get the first token from `GET /api/auth/csrf`. Registering or logging in returns a new one to use from then on.

### Accounts

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/auth/csrf` | | 200 `{ csrfToken }` |
| POST | `/api/auth/register` | `name`, `email`, `password`, `confirmPassword` | 201 `{ user, csrfToken }` |
| POST | `/api/auth/login` | `email`, `password` | 200 `{ user, csrfToken }` |
| POST | `/api/auth/logout` | | 204 |
| GET | `/api/auth/me` | | 200 `{ user, csrfToken }` |
| PATCH | `/api/auth/me` | any of `name`, `email`, `theme`; a new `email` also needs `currentPassword` | 200 `{ user }` |
| POST | `/api/auth/password` | `currentPassword`, `password`, `confirmPassword` | 204 |

A user looks like `{ id, name, email, theme, createdAt, updatedAt }`. Passwords need at least 8 characters.

### Tasks

| Method | Route | Success |
| --- | --- | --- |
| POST | `/api/tasks` | 201 with the created task |
| GET | `/api/tasks` | 200 with an array of tasks |
| GET | `/api/tasks?completed=true` or `false` | 200 with the matching tasks |
| GET | `/api/tasks/:id` | 200 with the task |
| PATCH | `/api/tasks/:id` | 200 with the updated task |
| DELETE | `/api/tasks/:id` | 204 |
| POST | `/api/tasks/bulk` | 200 `{ affected }` |

Only `title` is required when creating a task. PATCH accepts any of the same fields, but at least one.

| Field | Rule | Default |
| --- | --- | --- |
| `title` | 1 to 100 characters after trimming | |
| `description` | up to 5000 characters | `""` |
| `isCompleted` | `true` or `false` | `false` |
| `dueDate` | `"YYYY-MM-DD"` or `null` | `null` |
| `repeat` | `"none"`, `"daily"` or `"weekly"`; repeating needs a `dueDate` | `"none"` |
| `priority` | `1` high, `2` medium, `3` low, `4` none | `4` |
| `tags` | up to 10, each up to 30 characters, saved in lowercase | `[]` |
| `projectId` | the ID of one of your projects, or `null` for the Inbox | `null` |
| `checklist` | up to 50 `{ text, isCompleted }`; PATCH replaces the whole list | `[]` |

Query options for the list, which can be combined:

| Option | Values |
| --- | --- |
| `completed` | `true`, `false` |
| `view` | `inbox`, `today`, `upcoming`, `overdue` |
| `today` | the user's date; required for `today`, `upcoming` and `overdue` |
| `projectId` | one of your projects |
| `q` | text to find in titles and descriptions |
| `sort` | `createdAt` (newest first, the default), `dueDate` (earliest first), `priority` (highest first) |

The bulk body is `{ "action": "complete" | "reopen" | "delete", "ids": ["..."] }`. If any ID is missing or belongs to someone else, the request returns 404 and changes nothing.

### Projects

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/projects` | | 200 with a list |
| POST | `/api/projects` | `name`, optional `color` such as `"#4f6bed"` | 201 with the project |
| PATCH | `/api/projects/:id` | `name`, `color` or both | 200 with the project |
| DELETE | `/api/projects/:id` | | 204; its tasks move to the Inbox |

### Errors

```json
{ "error": { "message": "Please check the highlighted fields", "fields": { "title": "Title is required" } } }
```

`fields` appears only when specific fields are wrong.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input, including unknown fields and a wrong current password |
| 401 | Not logged in, or wrong login details |
| 403 | Missing or outdated CSRF token |
| 404 | Not found, or owned by another user |
| 409 | Email already registered |
| 413 | Request body larger than 100 KB |
| 429 | Too many attempts |
| 500 | Unexpected server error |

## Testing

### Automated tests

With MongoDB running:

```
npm test
```

Each run creates a database named `tascade_test_<random>` and drops it at the end. Your own data is not touched. Set `TEST_MONGODB_URI` in `.env` to use another server.

### Postman

1. Start the app.
2. In Postman, choose **Import** and select `postman/Tascade.postman_collection.json`.
3. Run the whole collection in order. It registers a new test account, and the cookie jar keeps you logged in.

If the app uses another address, change the collection's `baseUrl` variable. To send single requests, first run the **1. Log in** folder.

### Manual checklist

1. Register, then refresh the page. You stay logged in.
2. Add a task with a due date, priority and checklist. Edit it, refresh, and check that the date is the same.
3. Complete a task and switch between All, Pending and Completed. The counters stay the same.
4. Create a project, add a task to it, then delete the project. The task is in the Inbox.
5. Change your name and theme, then refresh.
6. Stop the server and try to complete a task. An error appears and the task stays unfinished.
7. Make the window as narrow as a phone. Everything still fits.
8. Use only the keyboard: Tab, Enter, Space, and Escape to close dialogs.
9. Turn on "reduce motion" in your system settings. Nothing slides or fades.
10. Log out and press Back. Your tasks are not shown.
