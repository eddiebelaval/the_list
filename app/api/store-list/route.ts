import { authorizeTasks, json } from "../../../lib/auth";
import { readBody } from "../../../lib/http";
import { createStoreItem, listStore } from "../../../lib/store";
import { STORE_BUCKETS, type StoreBucket } from "../../../lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  return json({ items: await listStore(caller.scope) });
}

export async function POST(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body == null || typeof body !== "object") return json({ error: "Expected JSON." }, 400);
  const input = body as { name?: unknown; bucket?: unknown };
  const bucket = typeof input.bucket === "string" && (STORE_BUCKETS as readonly string[]).includes(input.bucket)
    ? (input.bucket as StoreBucket)
    : "Grocery";
  const created = await createStoreItem(caller.scope, typeof input.name === "string" ? input.name : "", bucket, caller.label);
  if ("error" in created) return json({ error: created.error }, 400);
  return json({ item: created }, 201);
}
