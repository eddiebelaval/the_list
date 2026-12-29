import { authorizeTasks, json } from "../../../../lib/auth";
import { readBody } from "../../../../lib/http";
import { deleteTask, getTask, parseTaskInput, updateTask } from "../../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const { id } = await context.params;
  const task = await getTask(caller.scope, id);
  if (!task) return json({ error: "Task not found." }, 404);
  return json({ task });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const { id } = await context.params;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  const parsed = parseTaskInput(body, true);
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  if (Object.keys(parsed).length === 0) return json({ error: "Nothing to update." }, 400);
  const updated = await updateTask(caller.scope, id, parsed, caller.label);
  if ("error" in updated) return json({ error: updated.error }, updated.status);
  return json({ task: updated });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const { id } = await context.params;
  const deleted = await deleteTask(caller.scope, id);
  if (!deleted) return json({ error: "Task not found." }, 404);
  return json({ deleted: true });
}
