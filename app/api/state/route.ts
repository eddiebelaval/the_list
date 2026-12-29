import { authorizeTasks, json, viewerFromCaller } from "../../../lib/auth";
import { listCalendar, listCategories, listCollections, listStore, listTasks } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const caller = await authorizeTasks(request);
  if (caller instanceof Response) return caller;
  const [tasks, categories, storeList, collections, calendar] = await Promise.all([
    listTasks(caller.scope),
    listCategories(caller.scope),
    listStore(caller.scope),
    listCollections(caller.scope),
    listCalendar(caller.scope),
  ]);
  return json({
    tasks,
    categories,
    storeList,
    collections,
    calendar,
    viewer: viewerFromCaller(caller),
    syncedAt: new Date().toISOString(),
  });
}
