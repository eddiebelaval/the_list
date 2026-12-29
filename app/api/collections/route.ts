import { authorizeTasks, json } from "../../../lib/auth";
import { readBody, readId } from "../../../lib/http";
import {
  createCollectionItem,
  deleteCollectionItem,
  listCollections,
  updateCollectionItem,
} from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  return json({ collections: await listCollections(caller.scope) });
}

export async function POST(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const input = body as { collectionId?: unknown; title?: unknown; tag?: unknown; notes?: unknown };
  const created = await createCollectionItem(caller.scope, {
    collectionId: typeof input.collectionId === "string" ? input.collectionId : "",
    title: typeof input.title === "string" ? input.title : "",
    tag: typeof input.tag === "string" ? input.tag : "",
    notes: typeof input.notes === "string" ? input.notes : "",
    addedBy: caller.label,
  });
  if ("error" in created) return json({ error: created.error }, 400);
  return json({ item: created }, 201);
}

export async function PATCH(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Item id is required." }, 400);
  const input = body as { title?: unknown; tag?: unknown; notes?: unknown; status?: unknown; enrichment?: unknown };
  const updated = await updateCollectionItem(caller.scope, id, {
    title: typeof input.title === "string" ? input.title : undefined,
    tag: typeof input.tag === "string" ? input.tag : undefined,
    notes: typeof input.notes === "string" ? input.notes : undefined,
    status: input.status === "Visited" || input.status === "Open" ? input.status : undefined,
    enrichment: input.enrichment && typeof input.enrichment === "object" && !Array.isArray(input.enrichment)
      ? (input.enrichment as Record<string, unknown>)
      : undefined,
  });
  if (!updated) return json({ error: "Item not found." }, 404);
  return json({ item: updated });
}

export async function DELETE(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null) return json({ error: "Expected JSON." }, 400);
  const id = readId(body, new URL(request.url));
  if (!id) return json({ error: "Item id is required." }, 400);
  const deleted = await deleteCollectionItem(caller.scope, id);
  if (!deleted) return json({ error: "Item not found." }, 404);
  return json({ deleted: true });
}
