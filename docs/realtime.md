# Real-time and notifications

## Real-time connections

Socket.IO connections must send the current access token:

```js
const socket = io(serverUrl, { auth: { token } });
```

Rooms are managed by the server. A client asks to join a chat with
`join-chat` and the chat id; this only succeeds for chat members. Notifications
(`receive-notification`) are created by the server and delivered to the
signed-in user.

Messages are sent with `POST /api/v1/chat/message` or the `send-message` event.
Both are handled by the server, which saves the message and delivers it to the
chat's members; clients never choose the recipients. The socket event is
acknowledged with the stored message id and time. Live code edits carry a
revision, and a stale edit is answered with a conflict and the current
document. Read markers, read receipts and online presence are described in
[docs/socket-events.md](socket-events.md).

## Notifications

The server creates notifications itself and pushes them to the user's open
sockets as `receive-notification`; `GET /api/v1/notifications` lists them.
Each has a `type`:

- `follow`: someone followed you
- `like`: someone liked your status
- `reply`: someone replied to your status
- `mention`: someone wrote `@yourusername` in a chat you are a member of
- `group`: someone added you to a group

Nobody is notified about their own actions, and a notification that would repeat
an earlier one (following again, liking again) is not created a second time.
Notifications about content that is deleted (a status, a message, a group) are
deleted with it. `seen` tells whether one has been read:
`GET /api/v1/notifications/unread-count` returns `{ unreadCount }`,
`PATCH /api/v1/notifications/{id}/read` marks one and
`PATCH /api/v1/notifications/read-all` marks all of them. (`message` and
`status` are older kinds that are no longer created.)
