# Contributing to DevSphere

Thanks for thinking about contributing! DevSphere is a small, hand-written
backend, and help of any size is welcome: a typo fix, a test, a bug report or a
new feature. This page tells you how to get set up and what makes a pull
request easy to review.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting set up

You need Node.js 20 or newer (CI and the Docker image use Node 22), pnpm and
Docker for the databases. The repository pins its pnpm version in
`package.json`, so Corepack picks the right one:

```bash
git clone https://github.com/Prabodh-dev/DevSphere.git
cd DevSphere
corepack enable
pnpm install
```

Use pnpm only; please do not commit a `package-lock.json` or a `yarn.lock`.

To run the app locally, copy `.env.example` to `.env` and set at least
`MONGO_URI` and `JWT_SECRET` (32 or more characters), then run `pnpm dev`. The
README has a quick start that runs everything with `docker compose` instead.

## Running the tests

The tests are integration tests: they talk to a real MongoDB and a real Redis.
Start throwaway ones with Docker:

```bash
docker run -d --name devsphere-test-mongo -p 27017:27017 mongo:7
docker run -d --name devsphere-test-redis -p 6379:6379 redis:7-alpine

export TEST_MONGO_URI=mongodb://127.0.0.1:27017
export REDIS_URL=redis://127.0.0.1:6379
pnpm test
```

The whole suite takes a few minutes. Each test file uses its own database and
Redis key prefix, which are removed afterwards, so never point `TEST_MONGO_URI`
at a database you care about. To run one file or one test:

```bash
pnpm exec vitest run tests/chat.test.js
pnpm exec vitest run -t "marks one read"
```

Tests set every environment variable they use, so a local `.env` does not
change the results. A test that starts a socket server or a Redis client must
close it in `afterAll`, and a test that changes the environment must put it
back (see `tests/helpers/` for the helpers).

## Before you push

```bash
pnpm lint            # ESLint
pnpm format:check    # Prettier (pnpm format fixes it)
pnpm test
```

CI runs the same commands, plus `pnpm audit --prod --audit-level high` and a
Docker build of the compose stack.

## Making a change

- Fork the repository and create a branch from `main`. Short names with a
  prefix work well: `feature/snippet-search`, `fix/refresh-cookie-path`,
  `docs/quick-start`.
- Keep a change focused. A bug fix and an unrelated refactor belong in separate
  pull requests, or at least in separate commits.
- Every behaviour change needs a test that fails without the change and passes
  with it. Bug fixes should start with a test that shows the bug.
- Follow the layers described in [docs/architecture.md](docs/architecture.md):
  routes, validation, controllers, services, models. A test checks the import
  rules.
- A new route needs an entry in `openapi/spec.js`, and a new socket event needs
  a row in `docs/socket-events.md`; tests check both.
- A new environment variable goes into `config/index.js`, `.env.example` and the
  README table.
- Update the CHANGELOG (under "Unreleased") for anything users or operators will
  notice.
- Never commit secrets, real credentials or personal data, and never put them in
  tests or examples.

### Commit messages

Short, in the imperative, describing what the change does:

```
Add an unread count to the chat list
Fix the refresh cookie path
Document the scaling setup
```

No need for prefixes or long bodies, but explain the "why" in the body when it
is not obvious.

## What a good pull request looks like

- It does one thing and says what and why in a few sentences.
- It has tests, and `pnpm lint`, `pnpm format:check` and `pnpm test` pass.
- It updates the docs when behaviour changes.
- It is small enough to review in one sitting. For anything big, please open an
  issue first so we can agree on the approach before you spend the time.

The pull request template has a short checklist. Reviews may ask for changes;
that is normal and not a judgement of you. I try to answer within a week or so,
but this is a spare-time project, so please be patient.

## Reporting bugs and asking for features

- Search the existing issues first.
- For a bug, open an issue with the bug report form: what you did, what you
  expected, what happened, and your versions. A curl command that reproduces it
  is the best report. Remove tokens and personal data from anything you paste.
- For an idea, use the feature request form and describe the problem before the
  solution.
- **Security problems are different:** do not open a public issue. Follow
  [SECURITY.md](SECURITY.md).

Questions about how the code works are fine as issues too.
