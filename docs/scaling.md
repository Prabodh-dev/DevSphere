# Scaling

One instance needs nothing but MongoDB. To run several instances behind a load
balancer, set `REDIS_URL` to the same Redis on all of them (and `REDIS_KEY_PREFIX`
if the Redis is shared with something else).

| Needs Redis to work across instances | Without Redis                                     |
| ------------------------------------ | ------------------------------------------------- |
| Socket.IO rooms and events (adapter) | Each instance only reaches its own sockets        |
| HTTP and socket rate limits          | Each instance counts on its own, in memory        |
| Online presence (connection counts)  | Each instance only knows its own connections      |
| Live code working copies             | Each instance keeps its own, so edits can diverge |

Everything else (accounts, chats, messages, read markers, last seen times) is
stored in MongoDB and is shared anyway.

- Socket.IO clients start with HTTP long polling before upgrading to a
  WebSocket, so the load balancer needs sticky sessions, or clients should
  connect with `transports: ["websocket"]`.
- If Redis goes down the instances keep running. Rate limits and presence fall
  back to memory with a warning in the log, the adapter reconnects by itself,
  and removing a member, blocking a user or ending a login still closes the
  sockets of the instance that handles the request.
- Presence entries expire if an instance disappears without closing its
  connections, so users do not stay online forever. Live code edits not yet
  written to MongoDB when an instance is killed are lost (at most
  `LIVE_CODE_FLUSH_MS` of typing).
- `/readyz` reports Redis as a field only: a Redis outage does not make an
  instance unready.
