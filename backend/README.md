# Team Task Tracker API

Backend implementation for the NxtWave SDE II take-home assignment. It uses Express, MongoDB, Mongoose, Redis, JWT access tokens, refresh token rotation, middleware-level RBAC, Swagger docs, and Docker Compose.

## Run

```bash
docker compose up --build
```

API: `http://localhost:5000/api`

Swagger UI: `http://localhost:5000/api-docs`

OpenAPI JSON: `http://localhost:5000/openapi.json`

The repository includes a development `.env` so the reviewer can run Docker Compose immediately. Replace the JWT secrets before using this outside a local review environment.

## Auth Flow

Create the first organization admin:

```http
POST /api/auth/register
{
  "name": "Admin User",
  "email": "admin@example.com",
  "password": "Password123",
  "organizationName": "NxtWave"
}
```

Join an existing organization as a member:

```http
POST /api/auth/register
{
  "name": "Member User",
  "email": "member@example.com",
  "password": "Password123",
  "organizationId": "<organization id>"
}
```

Login returns:

```json
{
  "user": {},
  "tokens": {
    "accessToken": "...",
    "refreshToken": "..."
  }
}
```

Use `Authorization: Bearer <accessToken>` for protected endpoints. `POST /api/auth/refresh` rotates refresh tokens; reuse of an old refresh token clears the user's stored refresh tokens.

## Roles And Permissions

RBAC is enforced in route middleware with `authenticate` and `authorize`.

`ADMIN`

- Full organization access.
- Can manage users, projects, and tasks.

`MANAGER`

- Can manage projects and tasks.
- Cannot manage users.

`MEMBER`

- Can list/view only tasks assigned to them.
- Can update status only for assigned tasks.
- Cannot create, edit, delete tasks or manage projects/users.

## Task Status Transitions

Task status is not free-form. The server allows only:

```text
TODO -> IN_PROGRESS -> IN_REVIEW -> DONE
TODO -> BLOCKED
IN_PROGRESS -> BLOCKED
IN_REVIEW -> BLOCKED
```

Only the assignee, `MANAGER`, or `ADMIN` can update a task status.

## Main Endpoints

Auth:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`

Users:

- `GET /api/users` admin/manager
- `PATCH /api/users/:id/role` admin only
- `DELETE /api/users/:id` admin only

Projects:

- `GET /api/projects`
- `GET /api/projects/:id`
- `POST /api/projects` admin/manager
- `PATCH /api/projects/:id` admin/manager
- `DELETE /api/projects/:id` admin/manager

Tasks:

- `GET /api/tasks?page=1&limit=10&status=TODO&priority=HIGH&assignee=<userId>`
- `GET /api/tasks/:id`
- `POST /api/tasks` admin/manager
- `PATCH /api/tasks/:id` admin/manager
- `PATCH /api/tasks/:id/status`
- `DELETE /api/tasks/:id` admin/manager
- `GET /api/tasks/analytics` bonus endpoint, admin/manager

## Database Schema

`organizations`

- `name`

`users`

- `name`
- `email`
- `password`
- `role`: `ADMIN | MANAGER | MEMBER`
- `organization`
- `refreshTokens`: hashed refresh token records

`projects`

- `name`
- `description`
- `organization`
- `createdBy`

`tasks`

- `title`
- `description`
- `priority`: `LOW | MEDIUM | HIGH`
- `status`: `TODO | IN_PROGRESS | IN_REVIEW | DONE | BLOCKED`
- `assignee`
- `project`
- `organization`
- `due_date`
- `completedAt`
- `createdBy`
- `statusHistory`

## Indexes And Design Decision

Tasks are scoped by organization because every permission check is organization-local. The most common task lookups are filtered by assignee, status, due date, and priority, so the Task model defines:

```js
taskSchema.index({ organization: 1, assignee: 1, status: 1 });
taskSchema.index({ organization: 1, status: 1 });
taskSchema.index({ organization: 1, due_date: 1 });
taskSchema.index({ organization: 1, priority: 1 });
```

Design decision: `organization` is denormalized onto tasks and projects even though it is reachable through users/projects. This keeps authorization and list queries simple, avoids cross-organization joins, and lets MongoDB use compound indexes that start with `organization`.

## Redis Caching

Task list responses are cached per assignee:

```text
task-list:<organizationId>:<assigneeId>:<page>:<limit>:<status>:<priority>
```

Caching is used when the request is assignee-specific. Member task lists are always assignee-specific because the backend forces `assignee=req.user.id`.

Invalidation strategy:

- On task create: invalidate the new assignee's task-list keys.
- On task update: invalidate old and new assignee keys.
- On task status update: invalidate the assignee's keys.
- On task delete: invalidate the deleted task assignee's keys.

The cache TTL is intentionally short (`TASK_LIST_CACHE_TTL_SECONDS`, default `120`) so accidental missed invalidations are bounded during review and development.

## Error Shape

All errors use a consistent response shape:

```json
{
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "due_date must be a future date"
}
```

## Tests

```bash
npm install
npm test
```

The included test covers the critical task status transition rules. For more time, I would add integration tests for refresh token rotation, RBAC route protection, and Redis invalidation.

## What I Would Improve With More Time

- Add invite-based organization joining instead of public `organizationId` registration.
- Add integration tests with MongoDB Memory Server and Redis test containers.
- Add WebSocket or SSE notifications for assigned task status changes.
- Add cursor pagination for large task lists.
- Add audit logging around admin user management.
