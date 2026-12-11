# API

All paths start with `/api/v1`. Unversioned `/api/...` paths answer 404.

The full reference is generated from the same schemas the API validates with:

- interactive docs at `/api/v1/docs`
- the OpenAPI 3.1 document at `/api/v1/openapi.json`
- real-time events in [docs/socket-events.md](socket-events.md)

The docs are on by default and off in production unless `DOCS_ENABLED=true`.

Conventions:

- Everything except the routes marked public needs `Authorization: Bearer <access token>`.
- Errors always look like `{ "error": { "code", "message", "details"?, "requestId" } }` with a stable `code` such as `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED` or `UPLOADS_NOT_CONFIGURED`. Validation errors list the failing fields in `details`, and `requestId` matches the `X-Request-Id` response header.
- Lists take `limit` (default 30, at most 100) and `cursor`, and answer `{ "items": [...], "nextCursor": "..." | null }`. Pass `nextCursor` back as `cursor` for the next page. Cursors are opaque; an invalid one is a 400. Chat messages come newest first, so a later page holds older messages.
- Rate limited responses (429) carry a `Retry-After` header, and every response has `RateLimit` and `RateLimit-Policy` headers.
- Browsers can call the API from the origins in `CORS_ORIGINS`: credentials are allowed for them only, and the rate limit headers are readable.

Auth (`/api/v1/auth`)

- `POST /api/v1/auth/register` and `POST /api/v1/auth/login` (public): create or sign in, returns the access token and sets the refresh cookie.
- `POST /api/v1/auth/refresh` (cookie, allowed origin): rotate the refresh token and get a new access token.
- `POST /api/v1/auth/logout` (cookie, allowed origin): end the current login and clear the cookie.
- `POST /api/v1/auth/logout-all`: end every login of the user.
- `GET /api/v1/auth/sessions`: list active logins (`id`, `createdAt`, `lastUsedAt`, `userAgent`, `current`).
- `DELETE /api/v1/auth/sessions/:id`: end one login.
- `POST /api/v1/auth/change-password`: needs `currentPassword` and `newPassword`, ends the other logins.

Other areas

- `/profile`: `POST /` (bio, links, tags and an optional `avatar` file), `GET /me`, `GET /:userId` (public). Responses include follower and following counts.
- `/users`: follow and unfollow, paged `GET /:id/followers` and `/following`, `PATCH /me/tags`, paged `GET /?tag=`.
- `/chat`: `POST /access`, paged `GET /` (with `unreadCount`), `POST /message`, `POST /media` (an image, PDF or ZIP file as multipart `file` with `chatId`; `503 UPLOADS_NOT_CONFIGURED` without storage), paged `GET /message/:chatId`, `PUT /:chatId/read` (move your read marker forward). Media messages carry a signed link, never the storage key.
- `/presence`: `GET /?ids=a,b,c` (up to 100 user ids): online state and last seen time of yourself, people you share a chat with and people you follow. Other ids are left out.
- `/group`: `POST /create`, `PATCH /add`, `/remove`, `/rename`, `/leave`, `/promote`, `/demote` and `DELETE /:chatId`.
- `/status`: `POST /` (text, image or video), paged `GET /feed`, `GET` and `DELETE /:id`, `PUT` and `DELETE /:id/like`, `POST` and paged `GET /:id/replies`, `POST /:id/view`. Statuses show `likeCount`, `replyCount`, `viewCount` and `likedByMe`. Only the owner and the people who follow them can see or interact with a status, and statuses of blocked accounts are hidden.
- `/snippets`: `POST /`, paged `GET /` (public snippets by `tag` and `language`), paged `GET /mine` and `GET /user/:userId` (public ones), `GET`, `PATCH` and `DELETE /:id`. Snippets are private by default; a private one can only be read by its owner. `POST /snippets/highlight` stays public and rate limited.
- `/live-code/:chatId` (with its `revision`), `/notifications` (paged list, `unread-count`, `PATCH /:id/read`, `PATCH /read-all`), `/report` (messages, statuses, public snippets and users; the target must exist; one open report per user and target).
- `/admin` (admin role only): paged users, block and unblock, paged `GET /reports?status=open|resolved|all`, `DELETE /remove/:type/:id` (message, status, snippet, or user, which blocks the account).
- `GET /healthz` and `GET /readyz` (not versioned, no token): liveness and readiness. `/metrics` is served when `METRICS_ENABLED=true`. See [operations.md](operations.md).
