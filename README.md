# the_list_e2

A shared board for Eddie and Estefany. Tasks, the store list, collections, and calendar events live in Postgres. The browser uses Grok Bot sign-in, and the API also accepts `Authorization: Bearer $THE_LIST_API_KEY`.

## Local

```bash
env -u DATABASE_URL npm run dev
```

The local database seeds the v2 list once, then keeps later edits. The signed-in viewer on the dev server is simulated.

## API

- `GET /api/state`
- `GET|POST|PATCH|DELETE /api/tasks`
- `GET|PATCH|DELETE /api/tasks/:id`
- `GET|POST /api/store-list`
- `PATCH|DELETE /api/store-list/:id`
- `POST /api/store-list/clear-checked`
- `GET|POST|PATCH|DELETE /api/collections`
- `GET|POST|PATCH|DELETE /api/calendar`
