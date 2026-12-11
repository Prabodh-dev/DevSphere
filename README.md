# DevSphere

[![CI](https://github.com/Prabodh-dev/DevSphere/actions/workflows/ci.yml/badge.svg)](https://github.com/Prabodh-dev/DevSphere/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Prabodh-dev/DevSphere/actions/workflows/codeql.yml/badge.svg)](https://github.com/Prabodh-dev/DevSphere/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/github/license/Prabodh-dev/DevSphere)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22-339933?logo=node.js&logoColor=white)](package.json)

DevSphere is the backend of a social platform for developers: a REST API and a
Socket.IO server, built with Node.js, Express 5 and MongoDB, where people can
follow each other, chat one to one or in groups, share code snippets, edit a
code document together and post short-lived statuses. This repository contains
the server only; there is no frontend.

## Features

Everything below exists in the code and is covered by tests.

- **Accounts:** registration and login with short-lived access tokens and
  rotating refresh tokens (httpOnly cookie, reuse detection), session list and
  logout, password change
- **Profiles:** bio, links, tags and an avatar (S3), follow and unfollow, tag
  search
- **Chat:** one-to-one and group chats with text, code, image and file
  (PDF, ZIP) messages, server-side delivery over Socket.IO, typing indicators,
  read markers and receipts, unread counts, `@mentions`
- **Groups:** create, add and remove members, rename, leave, promote and demote
  admins, delete
- **Presence:** online state and last seen time, shown only for yourself, people
  you share a chat with and people you follow
- **Live code:** one shared code document per chat with revisions and conflict
  replies
- **Statuses:** 24-hour text, image and video posts with likes, replies and
  view counts
- **Snippets:** save code snippets (public or private, tags, language), search
  public ones, server-side syntax highlighting
- **Notifications:** followers, status likes and replies, mentions and group
  invitations, with an unread count, delivered live
- **Moderation:** reports for messages, statuses, snippets and users, and basic
  admin endpoints (block accounts, remove reported content)
- **Operations:** OpenAPI 3.1 documentation, structured logs, Prometheus
  metrics, health checks, rate limits, graceful shutdown, and several instances
  behind a load balancer when Redis is available

What it does not have yet is listed in the [roadmap](#roadmap).

## Quick start

The fastest way to try DevSphere is Docker. You need Docker with Compose, `curl`
and `openssl`.

```bash
git clone https://github.com/Prabodh-dev/DevSphere.git
cd DevSphere

# One setting is required: a secret of at least 32 characters.
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
# Optional: serve the interactive API docs (they are off in the Docker image).
echo "DOCS_ENABLED=true" >> .env

docker compose up --build
```

Compose starts the app, MongoDB and Redis. Wait until the app is ready (in a
second terminal; the first build takes a few minutes):

```bash
curl http://localhost:5000/readyz
# {"status":"ok","db":"up","redis":"up"}
```

Register a user and log in. Passwords need at least 10 characters with a letter
and a digit:

```bash
curl -s -X POST http://localhost:5000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"ada","email":"ada@example.com","password":"a-long-passw0rd"}'

TOKEN=$(curl -s -X POST http://localhost:5000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"a-long-passw0rd"}' \
  | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')

# The access token works on protected routes:
curl -s http://localhost:5000/api/v1/chat -H "Authorization: Bearer $TOKEN"
# {"items":[],"nextCursor":null}
```

The access token lives for 15 minutes; login also sets an httpOnly refresh
cookie (see [docs/authentication.md](docs/authentication.md)). With
`DOCS_ENABLED=true`, open <http://localhost:5000/api/v1/docs> for the
interactive API reference. `scripts/smoke-test.sh` runs the same register and
login check automatically; CI uses it against the compose stack.

#### On Windows (PowerShell)

`sed` and `openssl` are usually not available in PowerShell, and `curl` there
is an alias of `Invoke-WebRequest`. This does the same with PowerShell's own
commands. Create the `.env` file, then start the stack:

```powershell
git clone https://github.com/Prabodh-dev/DevSphere.git
cd DevSphere

# A random secret of 64 hex characters, and the optional docs setting.
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })
"JWT_SECRET=$secret`nDOCS_ENABLED=true`n" | Set-Content -Encoding ascii -NoNewline .env

docker compose up --build
```

In a second PowerShell window, once `readyz` answers, register, log in and call
a protected route:

```powershell
Invoke-RestMethod http://localhost:5000/readyz | ConvertTo-Json

$base = "http://localhost:5000/api/v1"

$user = @{ username = "ada"; email = "ada@example.com"; password = "a-long-passw0rd" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/auth/register" -ContentType "application/json" -Body $user

$credentials = @{ email = "ada@example.com"; password = "a-long-passw0rd" } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" -Body $credentials
$token = $login.token

Invoke-RestMethod -Uri "$base/chat" -Headers @{ Authorization = "Bearer $token" } | ConvertTo-Json
# For a new user: "items" is an empty list and "nextCursor" is null.
```

Stop everything with `docker compose down` (add `-v` to delete the database).

### Running without Docker

You need Node.js 22 or newer, pnpm (`corepack enable` is enough) and a MongoDB:

```bash
pnpm install
cp .env.example .env   # set MONGO_URI and JWT_SECRET
pnpm dev               # or: pnpm start
```

Redis is optional. Without `REDIS_URL` the server runs as a single instance.

## Configuration

All settings are environment variables, read and validated once at startup by
[`config/index.js`](config/index.js). An invalid value stops the server with a
clear message. [`.env.example`](.env.example) lists them all with safe
placeholders; copy it to `.env`.

| Variable                   | Required    | Default                       | Purpose                                                                                   |
| -------------------------- | ----------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| `MONGO_URI`                | yes         |                               | MongoDB connection string (compose sets it for you)                                       |
| `JWT_SECRET`               | yes         |                               | Secret used to sign access tokens, at least 32 characters                                 |
| `NODE_ENV`                 | no          | `development`                 | `development`, `test` or `production` (the Docker image uses `production`)                |
| `PORT`                     | no          | `5000`                        | HTTP port                                                                                 |
| `TRUST_PROXY`              | no          | `0`                           | Number of reverse proxies in front of the app (recommended), or a list of their addresses |
| `CORS_ORIGINS`             | no          | none                          | Comma separated browser origins allowed to call the API                                   |
| `ACCESS_TOKEN_TTL`         | no          | `15m`                         | Access token lifetime (`30s`, `15m`, `2h`, `1d`)                                          |
| `REFRESH_TOKEN_TTL_DAYS`   | no          | `30`                          | Refresh token lifetime in days                                                            |
| `COOKIE_SECURE`            | no          | `false`                       | Set `true` when served over HTTPS, so the refresh cookie is `Secure`                      |
| `MONGO_AUTO_INDEX`         | no          | `true`, `false` in production | Build missing indexes at startup (production uses `pnpm db:indexes`)                      |
| `DOCS_ENABLED`             | no          | `true`, `false` in production | Serve the API docs page and the OpenAPI document                                          |
| `LOG_LEVEL`                | no          | `info`                        | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`                            |
| `LOG_PRETTY`               | no          | `false`                       | Human readable logs instead of JSON                                                       |
| `METRICS_ENABLED`          | no          | `false`                       | Serve Prometheus metrics at `/metrics`                                                    |
| `METRICS_TOKEN`            | no          | none                          | When set, `/metrics` needs this value as a bearer token                                   |
| `REDIS_URL`                | no          | none                          | Redis URL; needed to run several instances (see [docs/scaling.md](docs/scaling.md))       |
| `REDIS_KEY_PREFIX`         | no          | none                          | Prefix for the Redis keys the app writes                                                  |
| `LIVE_CODE_FLUSH_MS`       | no          | `2000`                        | Milliseconds live code edits wait before they are saved                                   |
| `RATE_LIMIT_MAX`           | no          | `300`                         | Requests per 15 minutes for `/api`                                                        |
| `AUTH_RATE_LIMIT_MAX`      | no          | `10`                          | Login and register requests per 15 minutes                                                |
| `REFRESH_RATE_LIMIT_MAX`   | no          | `60`                          | Token refresh requests per 15 minutes                                                     |
| `HIGHLIGHT_RATE_LIMIT_MAX` | no          | `30`                          | Snippet highlight requests per minute                                                     |
| `AVATAR_BUCKET`            | for uploads | none                          | S3 bucket for avatars, status media and chat media (use a private bucket)                 |
| `AWS_REGION`               | for uploads | `us-east-1` if blank          | AWS region of the bucket                                                                  |
| `AWS_ACCESS_KEY`           | for uploads | none                          | AWS access key id (optional if the environment provides AWS credentials)                  |
| `AWS_SECRET_KEY`           | for uploads | none                          | AWS secret access key                                                                     |
| `MEDIA_URL_TTL_SECONDS`    | no          | `300`                         | Lifetime of signed media links, at most `3600`                                            |
| `CHAT_IMAGE_MAX_MB`        | no          | `10`                          | Largest image that can be sent in a chat, in megabytes                                    |
| `CHAT_FILE_MAX_MB`         | no          | `20`                          | Largest PDF or ZIP file that can be sent in a chat, in megabytes                          |

Without `AVATAR_BUCKET` the server runs normally and every upload route answers
`503 UPLOADS_NOT_CONFIGURED`. More on proxies and the other settings is in
[docs/operations.md](docs/operations.md).

## Documentation

- [API reference](docs/api.md): conventions and a route overview. The full
  reference is generated from the code: with `DOCS_ENABLED=true` the server
  serves interactive docs at `/api/v1/docs` and the OpenAPI 3.1 document at
  `/api/v1/openapi.json`.
- [Socket events](docs/socket-events.md): the handshake, every event, payloads
  and limits
- [Architecture](docs/architecture.md): the layers and how a request flows
- [Authentication](docs/authentication.md): access and refresh tokens, sessions
- [Data model](docs/data-model.md): the collections, migrations and indexes
- [Real-time and notifications](docs/realtime.md)
- [Operations](docs/operations.md): logs, metrics, health, shutdown, admin
  access, uploads, deployment
- [Scaling](docs/scaling.md): running several instances with Redis
- [Changelog](CHANGELOG.md) and [release notes](docs/releases/v1.0.0.md)

## Testing

The tests are integration tests and need a real MongoDB and Redis. Start
throwaway ones with Docker and point the tests at them:

```bash
docker run -d --name devsphere-test-mongo -p 27017:27017 mongo:7
docker run -d --name devsphere-test-redis -p 6379:6379 redis:7-alpine

export TEST_MONGO_URI=mongodb://127.0.0.1:27017
export REDIS_URL=redis://127.0.0.1:6379
pnpm test
```

Each test file creates its own database and Redis key prefix and removes them
afterwards. Never point `TEST_MONGO_URI` at a database you care about. The suite
takes a few minutes. CI runs the same commands against MongoDB 6 and Redis 7.
See [CONTRIBUTING.md](CONTRIBUTING.md) for more.

## Scripts

| Command                   | What it does                                           |
| ------------------------- | ------------------------------------------------------ |
| `pnpm dev`                | Start with automatic restarts                          |
| `pnpm start`              | Start the server                                       |
| `pnpm lint`               | Run ESLint                                             |
| `pnpm format`             | Format the code with Prettier                          |
| `pnpm format:check`       | Check formatting                                       |
| `pnpm test`               | Run the test suite                                     |
| `pnpm make-admin <email>` | Give an existing user the admin role                   |
| `pnpm migrate`            | Apply pending data migrations (`--dry-run` to preview) |
| `pnpm db:indexes`         | Sync database indexes with the models                  |

## Project structure

```
.
├── app.js            Express app and middleware order
├── server.js         Startup, shutdown, database connection
├── socket.js         Socket.IO server and event handlers
├── socket/           Helpers for the socket handlers
├── config/           The validated settings and the Redis connection
├── routes/           Paths and the middleware of each route
├── schemas/          zod schemas for input and responses
├── controllers/      Read input, call a service, shape the response
├── services/         Business logic
├── models/           Mongoose schemas
├── middlewares/      Auth, validation, errors, logging, CORS, limits
├── utils/            Small helpers (tokens, pagination, logging, uploads)
├── migrations/       Ordered data migrations
├── scripts/          pnpm migrate, db:indexes, make-admin, smoke test
├── openapi/          The OpenAPI document builder
├── docs/             Guides, architecture, socket events, release notes
└── tests/
```

## Roadmap

These are ideas, not promises, and none of them exist yet:

- **User-to-user blocking.** Today only admins can block an account (it then
  cannot sign in). People cannot block each other.
- A post feed
- Email and push notifications
- Search across users, snippets and messages

Want to work on one? Open an issue to talk it through first; see
[CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing, security and license

- Contributions are welcome: read [CONTRIBUTING.md](CONTRIBUTING.md) and follow
  the [Code of Conduct](CODE_OF_CONDUCT.md).
- Please report vulnerabilities privately, as described in
  [SECURITY.md](SECURITY.md).
- DevSphere is released under the [MIT License](LICENSE).

Created and maintained by [Prabodh-dev](https://github.com/Prabodh-dev).
