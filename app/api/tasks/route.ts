import { authorizeTasks, json, viewerFromCaller } from "../../../lib/auth";
import { readBody, readId } from "../../../lib/http";
import {
  archiveDone,
  createTask,
  deleteTask,
  listCategories,
  listTasks,
  parseTaskInput,
  updateTask,
} from "../../../lib/store";
import type { TaskInput } from "../../../lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const [tasks, categories] = await Promise.all([listTasks(caller.scope), listCategories(caller.scope)]);
  return json({ tasks, categories, viewer: viewerFromCaller(caller) });
}

export async function POST(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  const parsed = parseTaskInput(body, false);
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  const created = await createTask(caller.scope, parsed as TaskInput, caller.label);
  if ("error" in created) return json({ error: created.error }, created.status);
  return json({ task: created }, 201);
}

export async function PATCH(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  if (body && typeof body === "object" && (body as { archiveDone?: unknown }).archiveDone === true) {
    const archived = await archiveDone(caller.scope);
    return json({ archived });
  }
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Task id is required." }, 400);
  const parsed = parseTaskInput(body, true);
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  if (Object.keys(parsed).length === 0) return json({ error: "Nothing to update." }, 400);
  const updated = await updateTask(caller.scope, id, parsed, caller.label);
  if ("error" in updated) return json({ error: updated.error }, updated.status);
  return json({ task: updated });
}

export async function DELETE(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Task id is required." }, 400);
  const deleted = await deleteTask(caller.scope, id);
  if (!deleted) return json({ error: "Task not found." }, 404);
  return json({ deleted: true });
}
