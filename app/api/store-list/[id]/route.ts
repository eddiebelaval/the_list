import { authorizeTasks, json } from "../../../../lib/auth";
import { readBody } from "../../../../lib/http";
import { deleteStoreItem, updateStoreItem } from "../../../../lib/store";
import { STORE_BUCKETS, type StoreBucket } from "../../../../lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const { id } = await context.params;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const input = body as { name?: unknown; bucket?: unknown; checked?: unknown };
  const patch: { name?: string; bucket?: StoreBucket; checked?: boolean } = {};
  if (typeof input.name === "string") patch.name = input.name;
  if (typeof input.bucket === "string" && (STORE_BUCKETS as readonly string[]).includes(input.bucket)) {
    patch.bucket = input.bucket as StoreBucket;
  }
  if (typeof input.checked === "boolean") patch.checked = input.checked;
  const updated = await updateStoreItem(caller.scope, id, patch);
  if (!updated) return json({ error: "Item not found." }, 404);
  return json({ item: updated });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const { id } = await context.params;
  const deleted = await deleteStoreItem(caller.scope, id);
  if (!deleted) return json({ error: "Item not found." }, 404);
  return json({ deleted: true });
}
