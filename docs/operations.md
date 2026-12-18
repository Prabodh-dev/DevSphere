# Operations

Running DevSphere: logging, metrics, health checks, shutdown, admin access,
uploads and deployment. How the code is organised is described in
[docs/architecture.md](architecture.md).

## Logging and request ids

Logs are JSON lines on stdout (set `LOG_PRETTY=true` for readable text while
developing). `LOG_LEVEL` sets the level, `info` by default; the tests run
silent. One line is written per request with the method, route pattern (never
the real path or ids), status, duration in milliseconds and request id, plus a
few lines for startup, shutdown, sockets and errors. Expected client errors
(4xx) are logged at `info`, an unconfigured upload as a warning, and only
unexpected failures as errors (with the stack). Authorization headers,
cookies, passwords and tokens are redacted and request bodies are not logged.
Socket log lines carry the connection id (`socketId`) and the verified `userId`.

Every response has an `X-Request-Id` header. A request id sent by the client is
kept if it is 1 to 64 characters of letters, digits, `.`, `_` or `-`; otherwise
a new one is made. The same id is `requestId` in every error body and in the log
line of the request, so a reported error can be found in the logs.

## Metrics

Set `METRICS_ENABLED=true` to serve Prometheus metrics at `GET /metrics`
(not versioned, not rate limited, off otherwise). If `METRICS_TOKEN` is set the
request needs `Authorization: Bearer <token>`; without a token anyone who can
reach the port can read the metrics, so keep it on a private network. Exposed:

- the default Node.js process metrics
- `http_request_duration_seconds` (histogram; labels `method`, `route` and
  `status_class`, where `route` is the pattern such as `/api/v1/users/:id/follow`)
- `socket_connections` (gauge) and `socket_events_total` (counter by `event`)
- `auth_refresh_total` (counter by `outcome`: `rotated`, `reuse_detected` or
  `rejected`)

No label ever holds a user id, email or token. A scrape configuration:

```yaml
scrape_configs:
  - job_name: devsphere
    metrics_path: /metrics
    scrape_interval: 15s
    # Only when METRICS_TOKEN is set:
    authorization:
      type: Bearer
      credentials_file: /etc/prometheus/devsphere-metrics-token
    static_configs:
      - targets: ["devsphere:5000"]
```

## Health

- `GET /healthz`: liveness. 200 while MongoDB is connected, 503 otherwise.
- `GET /readyz`: readiness. 200 only when MongoDB is connected, 503 otherwise.
  The body also reports Redis as `up`, `down` or `disabled`; Redis is optional
  and never makes the app unready.

Both are unversioned and need no token. The Docker `HEALTHCHECK` uses `/readyz`.

## Shutdown and crashes

On `SIGTERM` or `SIGINT` the server stops accepting connections, closes the
sockets, Redis and MongoDB and exits 0. If that takes longer than 10 seconds it
exits 1. After an unhandled promise rejection or an uncaught exception it logs
the error, tries the same graceful shutdown and exits 1, so a supervisor
restarts it.

## Admin access

There is no default admin. Register a normal account, then promote it:

```bash
pnpm make-admin you@example.com
```

Admin routes (`/api/v1/admin/...`) return 403 for everyone else. The script reads
`MONGO_URI` from the environment or `.env`.

## Uploads

Avatars (images, up to 2 MB), status media (images or videos, up to 20 MB) and
chat media (images, and PDF or ZIP files; limits `CHAT_IMAGE_MAX_MB` and
`CHAT_FILE_MAX_MB`) are stored in S3 under generated keys. The type of every
file is checked from its first bytes, not from what the client says. Use a
private bucket with public access blocked, and set `AVATAR_BUCKET`; without it
every upload route answers `503 UPLOADS_NOT_CONFIGURED`. API responses contain short-lived signed links (see
`MEDIA_URL_TTL_SECONDS`), so clients should not store or cache those URLs.
Stored files of statuses are deleted once the status is no longer visible, and
the files of a message or a group are deleted with them.

## Deployment

Configuration is done entirely through environment variables (see the configuration table in the [README](../README.md#configuration)). Any
host that can run the Docker image or `pnpm start` with those variables set
will work.

A workflow (`.github/workflows/release.yml`) builds the image on a native amd64
runner and a native arm64 runner, smoke-tests each one (it loads the native
`bcrypt` module and hashes with it), and pushes them to
`ghcr.io/prabodh-dev/devsphere` as one multi-architecture image when a `vX.Y.Z`
tag is pushed, tagged `X.Y.Z`, `X.Y`, `X` and `latest`. Started by hand from the
Actions tab, it only builds and tests and pushes nothing. The image runs with `NODE_ENV=production`, so
indexes are not built at startup: run `pnpm db:indexes` (and `pnpm migrate` when
upgrading) against the database first.
