# Data model

```mermaid
erDiagram
    User ||--o| UserProfile : "has"
    User ||--o{ Follow : "follower"
    User ||--o{ Follow : "following"
    User ||--o{ Session : "signs in with"
    User }o--o{ Chat : "member of"
    Chat ||--o{ Message : "contains"
    Chat |o--o| Message : "latestMessage"
    User ||--o{ Message : "sends"
    Chat ||--o| LiveCode : "shared code"
    Chat ||--o{ ChatRead : "read markers"
    User ||--o{ ChatRead : "has read up to"
    User ||--o{ Status : "posts"
    User ||--o{ Snippet : "saves"
    Status ||--o{ StatusLike : "liked by"
    Status ||--o{ StatusReply : "replies"
    Status ||--o{ StatusView : "viewed by"
    User ||--o{ Notification : "receives"
    User ||--o{ Report : "files"

    User {
        string username
        string email
        string avatarKey
        string[] tags
        string role
        boolean isBlocked
        date lastSeenAt
    }
    UserProfile {
        string bio
        string github
        string linkedin
        string website
    }
    Follow {
        id follower
        id following
        date createdAt
    }
    Session {
        string familyId
        string tokenHash
        date expiresAt
        date revokedAt
    }
    Chat {
        boolean isGroupChat
        string chatName
        id[] members
        id[] admins
        id latestMessage
    }
    Message {
        id chat
        id sender
        string type
        string text
    }
    LiveCode {
        id chatId
        string code
        number revision
    }
    ChatRead {
        id chat
        id user
        id lastReadMessage
        date lastReadAt
    }
    Snippet {
        id owner
        string title
        string code
        string language
        string[] tags
        string visibility
    }
    Status {
        string type
        date visibleUntil
        date expiresAt
        number likeCount
        number replyCount
        number viewCount
    }
    StatusLike {
        id status
        id user
    }
    StatusReply {
        id status
        id user
        string text
    }
    StatusView {
        id status
        id user
    }
    Notification {
        string type
        boolean seen
    }
    Report {
        string targetType
        id targetId
        string status
    }
```

The user record owns the username, avatar and tags; the profile only holds the
bio and links. A follow is one `Follow` document with a unique
`(follower, following)` pair, so following is safe to repeat or race. Each chat
points at its newest message through `latestMessage`, which drives the chat list
order and preview. A report targets a message, a status or a user (by
`targetType` and `targetId`) and stays on record, marked `resolved`, after an
admin acts on it.

## Migrations and indexes

Data changes ship as ordered, repeatable migrations in `migrations/`. They never
run when the server starts.

```bash
pnpm migrate --dry-run   # report what would change, write nothing
pnpm migrate             # apply pending migrations
pnpm db:indexes          # create missing indexes and drop stale ones
```

Applied steps are recorded in the `migrations` collection, and every step is
safe to run more than once. When upgrading an existing database, run
`pnpm migrate` first and `pnpm db:indexes` after it (the unique indexes need the
cleaned-up data). Back up the database before the first run.

| Step                            | What it does                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `001-user-timestamps`           | Fills `createdAt` (from the id when missing) and `updatedAt` on users                                                                    |
| `002-follows-from-user-arrays`  | Turns the embedded follower and following arrays into `Follow` documents, skipping duplicates and unknown users, then removes the arrays |
| `003-profile-fields-to-user`    | Moves profile-only avatar and tags onto the user (tags are merged, at most 20) and removes the profile copies                            |
| `004-chat-latest-message`       | Sets `latestMessage` on chats that already have messages                                                                                 |
| `005-merge-duplicate-live-code` | Keeps the most recently updated live code document per chat                                                                              |
| `006-report-status`             | Gives reports a status and resolves repeat open reports from the same user                                                               |

Mongoose builds missing indexes at startup when `MONGO_AUTO_INDEX` is `true`.
That is the default, except when `NODE_ENV=production` (the Docker image sets
it), where indexes are synced explicitly with `pnpm db:indexes` instead. Use
`pnpm db:indexes --dry-run` to see the difference first. The compose file turns
startup indexing on for the local database.
