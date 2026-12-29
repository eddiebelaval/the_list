import { authorizeTasks, json } from "../../../../lib/auth";
import { readBody } from "../../../../lib/http";
import { clearCheckedStore, restoreStoreItems } from "../../../../lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const body = await readBody(request);
  if (body && typeof body === "object" && Array.isArray((body as { restore?: unknown }).restore)) {
    const ids = (body as { restore: unknown[] }).restore.filter((id): id is string => typeof id === "string");
    const restored = await restoreStoreItems(caller.scope, ids);
    return json({ restored });
  }
  const cleared = await clearCheckedStore(caller.scope);
  return json({ cleared });
}
