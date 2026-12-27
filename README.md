# the_list

A shared mobile board for Eddie and Estefany. Tasks live in Postgres, the browser uses Grok Bot sign-in, and `/api/tasks` also accepts `Authorization: Bearer $THE_LIST_API_KEY`.

## Local

```bash
env -u DATABASE_URL npm run dev
```

The local database starts empty in `.pglite/`. The signed-in viewer on the dev server is simulated.

## API

- `GET /api/tasks`
- `POST /api/tasks`
- `PATCH /api/tasks`
- `DELETE /api/tasks`

Browser requests use the signed-in viewer. Bot chats send the shared API key.
