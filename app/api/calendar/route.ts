import { authorizeTasks, json } from "../../../lib/auth";
import { readBody, readId } from "../../../lib/http";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  listCalendar,
  updateCalendarEvent,
} from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  return json({ events: await listCalendar(caller.scope) });
}

export async function POST(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const input = body as { title?: unknown; startsAt?: unknown; endsAt?: unknown; allDay?: unknown; notes?: unknown; taskId?: unknown };
  const created = await createCalendarEvent(caller.scope, {
    title: typeof input.title === "string" ? input.title : "",
    startsAt: typeof input.startsAt === "string" ? input.startsAt : "",
    endsAt: typeof input.endsAt === "string" ? input.endsAt : null,
    allDay: Boolean(input.allDay),
    notes: typeof input.notes === "string" ? input.notes : "",
    taskId: typeof input.taskId === "string" ? input.taskId : "",
  });
  if ("error" in created) return json({ error: created.error }, 400);
  return json({ event: created }, 201);
}

export async function PATCH(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Event id is required." }, 400);
  const input = body as { title?: unknown; startsAt?: unknown; endsAt?: unknown; allDay?: unknown; notes?: unknown };
  const updated = await updateCalendarEvent(caller.scope, id, {
    title: typeof input.title === "string" ? input.title : undefined,
    startsAt: typeof input.startsAt === "string" ? input.startsAt : undefined,
    endsAt: input.endsAt === null ? null : typeof input.endsAt === "string" ? input.endsAt : undefined,
    allDay: typeof input.allDay === "boolean" ? input.allDay : undefined,
    notes: typeof input.notes === "string" ? input.notes : undefined,
  });
  if (!updated) return json({ error: "Event not found." }, 404);
  return json({ event: updated });
}

export async function DELETE(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Event id is required." }, 400);
  const deleted = await deleteCalendarEvent(caller.scope, id);
  if (!deleted) return json({ error: "Event not found." }, 404);
  return json({ deleted: true });
}
