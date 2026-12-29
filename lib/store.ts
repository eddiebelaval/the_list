import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { readyScope } from "./ready";
import {
  DEFAULT_CATEGORIES,
  HORIZONS,
  OWNERS,
  PRIORITIES,
  STATUSES,
  STORE_BUCKETS,
  type BoardScope,
  type CalendarEvent,
  type Collection,
  type CollectionItem,
  type Horizon,
  type Owner,
  type Place,
  type Priority,
  type Status,
  type StoreBucket,
  type StoreItem,
  type Task,
  type TaskInput,
  type TaskStep,
} from "./types";

const TITLE_MAX = 200;
const TEXT_MAX = 4000;
const NAME_MAX = 80;

type TaskRow = {
  id: string;
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  space: string;
  category: string;
  status: Status;
  priority: string;
  due_date: Date | string | null;
  due_label: string;
  top_focus: boolean;
  next_move: string;
  prep: string;
  delegated_to: string;
  enrichment: Record<string, unknown> | string;
  steps: TaskStep[] | string;
  created_at: Date | string;
  updated_at: Date | string;
  completed_at: Date | string | null;
  created_by: string;
  completed_by: string;
};

function iso(value: Date | string | null): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function dateOnly(value: Date | string | null): string {
  if (value == null) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function asJson<T>(value: T | string, fallback: T): T {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value ?? fallback;
}

function spaceOf(owner: Owner): Task["space"] {
  return owner === "Both" ? "Us" : owner;
}

function toTask(row: TaskRow): Task {
  const owner = row.owner;
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    link: row.link,
    horizon: row.horizon,
    owner,
    space: row.space === "Eddie" || row.space === "Estefany" || row.space === "Us" ? row.space : spaceOf(owner),
    category: row.category,
    status: row.status,
    priority: row.priority === "P1" || row.priority === "P3" ? row.priority : "P2",
    dueDate: dateOnly(row.due_date),
    dueLabel: row.due_label,
    topFocus: Boolean(row.top_focus),
    nextMove: row.next_move,
    prep: row.prep,
    delegatedTo: row.delegated_to,
    enrichment: asJson(row.enrichment, {}),
    steps: asJson(row.steps, []),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
    completedAt: iso(row.completed_at),
    createdBy: row.created_by,
    completedBy: row.completed_by,
  };
}

const TASK_COLUMNS = `id, title, notes, link, horizon, owner, space, category, status, priority,
  due_date, due_label, top_focus, next_move, prep, delegated_to, enrichment, steps,
  created_at, updated_at, completed_at, created_by, completed_by`;

export async function listTasks(scope: BoardScope): Promise<Task[]> {
  await readyScope(scope);
  const rows = await sql<TaskRow>(
    `select ${TASK_COLUMNS} from tasks
      where scope = $1 and archived_at is null
      order by updated_at desc
      limit 1000`,
    [scope],
  );
  return rows.map(toTask);
}

export async function getTask(scope: BoardScope, id: string): Promise<Task | null> {
  await readyScope(scope);
  const rows = await sql<TaskRow>(
    `select ${TASK_COLUMNS} from tasks where scope = $1 and id = $2 and archived_at is null`,
    [scope, id],
  );
  return rows[0] ? toTask(rows[0]) : null;
}

function cleanText(value: unknown, max: number, fallback = ""): string | null {
  if (value == null) return fallback;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function cleanLink(value: unknown): string | null {
  const text = cleanText(value, 500);
  if (text == null) return null;
  if (text === "") return "";
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function cleanDate(value: unknown): string | null {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return value;
}

function cleanSteps(value: unknown): TaskStep[] | null {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 80) return null;
  const steps: TaskStep[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const step = entry as Record<string, unknown>;
    const text = cleanText(step.text, 400);
    if (!text) return null;
    const owner = step.owner === "bot-done" || step.owner === "bot-can-help" || step.owner === "you" ? step.owner : undefined;
    steps.push({
      id: typeof step.id === "string" && step.id ? step.id.slice(0, 240) : randomUUID(),
      text,
      done: Boolean(step.done),
      owner,
      botPrompt: typeof step.botPrompt === "string" ? step.botPrompt.slice(0, 400) : undefined,
      cleared: Boolean(step.cleared),
    });
  }
  return steps;
}

export function parseTaskInput(body: unknown, partial: boolean): Partial<TaskInput> | { error: string } {
  if (body == null || typeof body !== "object") return { error: "Expected a JSON object." };
  const input = body as Record<string, unknown>;
  const next: Partial<TaskInput> = {};

  if (!partial || "title" in input) {
    const title = cleanText(input.title, TITLE_MAX);
    if (!title) return { error: "Title is required." };
    next.title = title;
  }
  if (!partial || "notes" in input) {
    const notes = cleanText(input.notes ?? "", TEXT_MAX);
    if (notes == null) return { error: "Notes are too long." };
    next.notes = notes;
  }
  if (!partial || "link" in input) {
    const link = cleanLink(input.link ?? "");
    if (link == null) return { error: "Link must be an http or https URL." };
    next.link = link;
  }
  if (!partial || "horizon" in input) {
    if (typeof input.horizon !== "string" || !(HORIZONS as readonly string[]).includes(input.horizon)) {
      return { error: "Horizon must be Day, Week, Month, or Year." };
    }
    next.horizon = input.horizon as Horizon;
  }
  if (!partial || "owner" in input) {
    if (typeof input.owner !== "string" || !(OWNERS as readonly string[]).includes(input.owner)) {
      return { error: "Owner must be Eddie, Estefany, or Both." };
    }
    next.owner = input.owner as Owner;
  }
  if (!partial || "category" in input) {
    const category = cleanText(input.category, 40);
    if (!category) return { error: "Category is required." };
    next.category = category.replace(/\s+/g, " ");
  }
  if (!partial || "status" in input) {
    const status = input.status ?? "Open";
    if (typeof status !== "string" || !(STATUSES as readonly string[]).includes(status)) {
      return { error: "Status must be Open, In Progress, Waiting, or Done." };
    }
    next.status = status as Status;
  }
  if (!partial || "priority" in input) {
    const priority = input.priority ?? "P2";
    if (typeof priority !== "string" || !(PRIORITIES as readonly string[]).includes(priority)) {
      return { error: "Priority must be P1, P2, or P3." };
    }
    next.priority = priority as Priority;
  }
  if (!partial || "dueDate" in input) {
    const dueDate = cleanDate(input.dueDate ?? "");
    if (dueDate == null) return { error: "Due date must be YYYY-MM-DD." };
    if (!partial && dueDate === "") return { error: "Due date is required." };
    next.dueDate = dueDate;
  }
  if (!partial || "dueLabel" in input) {
    const dueLabel = cleanText(input.dueLabel ?? "", 80);
    if (dueLabel == null) return { error: "Due label is too long." };
    next.dueLabel = dueLabel;
  }
  if (!partial || "topFocus" in input) next.topFocus = Boolean(input.topFocus);
  if (!partial || "nextMove" in input) {
    const nextMove = cleanText(input.nextMove ?? "", TEXT_MAX);
    if (nextMove == null) return { error: "Next move is too long." };
    next.nextMove = nextMove;
  }
  if (!partial || "prep" in input) {
    const prep = cleanText(input.prep ?? "", TEXT_MAX);
    if (prep == null) return { error: "Prep is too long." };
    next.prep = prep;
  }
  if (!partial || "delegatedTo" in input) {
    const delegatedTo = cleanText(input.delegatedTo ?? "", 200);
    if (delegatedTo == null) return { error: "Delegated to is too long." };
    next.delegatedTo = delegatedTo;
  }
  if (!partial || "steps" in input) {
    const steps = cleanSteps(input.steps ?? []);
    if (!steps) return { error: "Steps are invalid." };
    next.steps = steps;
  }
  if ("enrichment" in input) {
    if (!input.enrichment || typeof input.enrichment !== "object" || Array.isArray(input.enrichment)) {
      return { error: "Enrichment must be an object." };
    }
    next.enrichment = input.enrichment as Record<string, unknown>;
  }
  return next;
}

async function rememberCategory(scope: BoardScope, name: string): Promise<void> {
  await sql("insert into categories (scope, name) values ($1, $2) on conflict do nothing", [scope, name]);
}

export async function listCategories(scope: BoardScope): Promise<string[]> {
  await readyScope(scope);
  for (const name of DEFAULT_CATEGORIES) await rememberCategory(scope, name);
  const rows = await sql<{ name: string }>(
    "select name from categories where scope = $1 order by name asc",
    [scope],
  );
  const seen = new Set<string>();
  const names: string[] = [];
  for (const name of [...DEFAULT_CATEGORIES, ...rows.map((row) => row.name)]) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

export async function createTask(
  scope: BoardScope,
  input: TaskInput,
  createdBy: string,
): Promise<Task | { error: string; status: number }> {
  await readyScope(scope);
  const count = await sql<{ n: number }>(
    "select count(*)::int as n from tasks where scope = $1 and archived_at is null",
    [scope],
  );
  if ((count[0]?.n ?? 0) >= 1000) return { error: "The list is full.", status: 409 };
  await rememberCategory(scope, input.category);
  const id = randomUUID();
  const done = input.status === "Done";
  const rows = await sql<TaskRow>(
    `insert into tasks (
        id, scope, title, notes, link, horizon, owner, category, status,
        space, due_date, due_label, priority, top_focus, next_move, prep, delegated_to, steps,
        completed_at, created_by, completed_by
      ) values (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17, $18::jsonb,
        case when $19 then now() else null end, $20, case when $19 then $20 else '' end
      )
      returning ${TASK_COLUMNS}`,
    [
      id,
      scope,
      input.title,
      input.notes,
      input.link,
      input.horizon,
      input.owner,
      input.category,
      input.status,
      spaceOf(input.owner),
      input.dueDate || null,
      input.dueLabel,
      input.priority,
      input.topFocus,
      input.nextMove,
      input.prep,
      input.delegatedTo,
      JSON.stringify(input.steps),
      done,
      createdBy,
    ],
  );
  return toTask(rows[0]);
}

export async function updateTask(
  scope: BoardScope,
  id: string,
  patch: Partial<TaskInput>,
  actor: string,
): Promise<Task | { error: string; status: number }> {
  const current = await getTask(scope, id);
  if (!current) return { error: "Task not found.", status: 404 };
  const next: TaskInput = {
    title: patch.title ?? current.title,
    notes: patch.notes ?? current.notes,
    link: patch.link ?? current.link,
    horizon: patch.horizon ?? current.horizon,
    owner: patch.owner ?? current.owner,
    category: patch.category ?? current.category,
    status: patch.status ?? current.status,
    priority: patch.priority ?? current.priority,
    dueDate: patch.dueDate ?? current.dueDate,
    dueLabel: patch.dueLabel ?? current.dueLabel,
    topFocus: patch.topFocus ?? current.topFocus,
    nextMove: patch.nextMove ?? current.nextMove,
    prep: patch.prep ?? current.prep,
    delegatedTo: patch.delegatedTo ?? current.delegatedTo,
    steps: patch.steps ?? current.steps,
    enrichment: patch.enrichment ?? current.enrichment,
  };
  await rememberCategory(scope, next.category);
  const becameDone = current.status !== "Done" && next.status === "Done";
  const leftDone = current.status === "Done" && next.status !== "Done";
  const rows = await sql<TaskRow>(
    `update tasks set
        title = $3, notes = $4, link = $5, horizon = $6, owner = $7, category = $8, status = $9,
        space = $10, due_date = $11, due_label = $12, priority = $13, top_focus = $14,
        next_move = $15, prep = $16, delegated_to = $17, steps = $18::jsonb, enrichment = $22::jsonb,
        updated_at = now(),
        completed_at = case when $19 then now() when $20 then null else completed_at end,
        completed_by = case when $19 then $21 when $20 then '' else completed_by end
      where scope = $1 and id = $2 and archived_at is null
      returning ${TASK_COLUMNS}`,
    [
      scope,
      id,
      next.title,
      next.notes,
      next.link,
      next.horizon,
      next.owner,
      next.category,
      next.status,
      spaceOf(next.owner),
      next.dueDate || null,
      next.dueLabel,
      next.priority,
      next.topFocus,
      next.nextMove,
      next.prep,
      next.delegatedTo,
      JSON.stringify(next.steps),
      becameDone,
      leftDone,
      actor,
      JSON.stringify(next.enrichment ?? {}),
    ],
  );
  return rows[0] ? toTask(rows[0]) : { error: "Task not found.", status: 404 };
}

export async function deleteTask(scope: BoardScope, id: string): Promise<boolean> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    "delete from tasks where scope = $1 and id = $2 returning id",
    [scope, id],
  );
  return rows.length > 0;
}

export async function archiveTasks(scope: BoardScope, ids: string[]): Promise<string[]> {
  await readyScope(scope);
  if (ids.length === 0 || ids.length > 200) return [];
  const rows = await sql<{ id: string }>(
    `update tasks set archived_at = now(), updated_at = now()
      where scope = $1 and id = any($2::text[]) and archived_at is null
      returning id`,
    [scope, ids],
  );
  return rows.map((row) => row.id);
}

export async function restoreTasks(scope: BoardScope, ids: string[]): Promise<number> {
  await readyScope(scope);
  if (ids.length === 0 || ids.length > 200) return 0;
  const rows = await sql<{ id: string }>(
    `update tasks set archived_at = null, updated_at = now()
      where scope = $1 and id = any($2::text[])
      returning id`,
    [scope, ids],
  );
  return rows.length;
}

export async function archiveDone(scope: BoardScope): Promise<number> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    `update tasks set archived_at = now(), updated_at = now()
      where scope = $1 and status = 'Done' and archived_at is null
      returning id`,
    [scope],
  );
  return rows.length;
}

function toStore(row: {
  id: string;
  name: string;
  bucket: StoreBucket;
  checked: boolean;
  created_at: Date | string;
  updated_at: Date | string;
  created_by: string;
}): StoreItem {
  return {
    id: row.id,
    name: row.name,
    bucket: row.bucket,
    checked: Boolean(row.checked),
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
    createdBy: row.created_by,
  };
}

export async function listStore(scope: BoardScope): Promise<StoreItem[]> {
  await readyScope(scope);
  const rows = await sql<Parameters<typeof toStore>[0]>(
    `select id, name, bucket, checked, created_at, updated_at, created_by
       from store_items
      where scope = $1 and archived_at is null and checked = false
      order by bucket asc, name asc
      limit 500`,
    [scope],
  );
  return rows.map(toStore);
}

export async function createStoreItem(
  scope: BoardScope,
  name: string,
  bucket: StoreBucket,
  createdBy: string,
): Promise<StoreItem | { error: string }> {
  const clean = cleanText(name, NAME_MAX);
  if (!clean) return { error: "Item name is required." };
  if (!(STORE_BUCKETS as readonly string[]).includes(bucket)) return { error: "Unknown bucket." };
  await readyScope(scope);
  const rows = await sql<Parameters<typeof toStore>[0]>(
    `insert into store_items (id, scope, name, bucket, created_by)
     values ($1, $2, $3, $4, $5)
     returning id, name, bucket, checked, created_at, updated_at, created_by`,
    [randomUUID(), scope, clean, bucket, createdBy],
  );
  return toStore(rows[0]);
}

export async function updateStoreItem(
  scope: BoardScope,
  id: string,
  patch: { name?: string; bucket?: StoreBucket; checked?: boolean },
): Promise<StoreItem | null> {
  await readyScope(scope);
  const current = await sql<Parameters<typeof toStore>[0]>(
    `select id, name, bucket, checked, created_at, updated_at, created_by
       from store_items where scope = $1 and id = $2 and archived_at is null`,
    [scope, id],
  );
  if (!current[0]) return null;
  const name = patch.name == null ? current[0].name : cleanText(patch.name, NAME_MAX);
  if (!name) return null;
  const bucket = patch.bucket ?? current[0].bucket;
  if (!(STORE_BUCKETS as readonly string[]).includes(bucket)) return null;
  const checked = patch.checked ?? current[0].checked;
  const rows = await sql<Parameters<typeof toStore>[0]>(
    `update store_items set name = $3, bucket = $4, checked = $5, updated_at = now(),
        archived_at = case when $5 then now() else archived_at end
      where scope = $1 and id = $2 and archived_at is null
      returning id, name, bucket, checked, created_at, updated_at, created_by`,
    [scope, id, name, bucket, checked],
  );
  return rows[0] ? toStore(rows[0]) : null;
}

export async function deleteStoreItem(scope: BoardScope, id: string): Promise<boolean> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    "delete from store_items where scope = $1 and id = $2 returning id",
    [scope, id],
  );
  return rows.length > 0;
}

export async function clearCheckedStore(scope: BoardScope): Promise<string[]> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    `update store_items set archived_at = now(), updated_at = now()
      where scope = $1 and checked = true and archived_at is null
      returning id`,
    [scope],
  );
  return rows.map((row) => row.id);
}

export async function restoreStoreItems(scope: BoardScope, ids: string[]): Promise<number> {
  await readyScope(scope);
  if (ids.length === 0 || ids.length > 200) return 0;
  const rows = await sql<{ id: string }>(
    `update store_items set archived_at = null, checked = false, updated_at = now()
      where scope = $1 and id = any($2::text[])
      returning id`,
    [scope, ids],
  );
  return rows.length;
}

function toCollectionItem(row: {
  id: string;
  collection_id: string;
  title: string;
  added_by: string;
  tag: string;
  status: "Open" | "Visited";
  notes: string;
  places: Place[] | string;
  enrichment: Record<string, unknown> | string;
  cross_listed_from: string;
  created_at: Date | string;
  updated_at: Date | string;
}): CollectionItem {
  return {
    id: row.id,
    collectionId: row.collection_id,
    title: row.title,
    addedBy: row.added_by,
    tag: row.tag,
    status: row.status === "Visited" ? "Visited" : "Open",
    notes: row.notes,
    places: asJson(row.places, []),
    enrichment: asJson(row.enrichment, {}),
    crossListedFrom: row.cross_listed_from,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  };
}

export async function listCollections(scope: BoardScope): Promise<Collection[]> {
  await readyScope(scope);
  const collections = await sql<{ id: string; name: string; description: string }>(
    "select id, name, description from collections where scope = $1 order by name asc",
    [scope],
  );
  const items = await sql<Parameters<typeof toCollectionItem>[0]>(
    `select id, collection_id, title, added_by, tag, status, notes, places, enrichment, cross_listed_from, created_at, updated_at
       from collection_items where scope = $1 order by title asc limit 500`,
    [scope],
  );
  return collections.map((collection) => ({
    id: collection.id,
    name: collection.name,
    description: collection.description,
    items: items.filter((item) => item.collection_id === collection.id).map(toCollectionItem),
  }));
}

export async function createCollectionItem(
  scope: BoardScope,
  input: { collectionId: string; title: string; tag?: string; notes?: string; addedBy: string },
): Promise<CollectionItem | { error: string }> {
  const title = cleanText(input.title, TITLE_MAX);
  if (!title) return { error: "Title is required." };
  await readyScope(scope);
  const collection = await sql<{ id: string }>(
    "select id from collections where scope = $1 and id = $2",
    [scope, input.collectionId],
  );
  if (!collection[0]) return { error: "Unknown collection." };
  const rows = await sql<Parameters<typeof toCollectionItem>[0]>(
    `insert into collection_items (id, scope, collection_id, title, added_by, tag, notes)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, collection_id, title, added_by, tag, status, notes, places, enrichment, cross_listed_from, created_at, updated_at`,
    [
      randomUUID(),
      scope,
      input.collectionId,
      title,
      input.addedBy,
      cleanText(input.tag ?? "", 40) ?? "",
      cleanText(input.notes ?? "", TEXT_MAX) ?? "",
    ],
  );
  return toCollectionItem(rows[0]);
}

export async function updateCollectionItem(
  scope: BoardScope,
  id: string,
  patch: { title?: string; tag?: string; notes?: string; status?: "Open" | "Visited"; enrichment?: Record<string, unknown> },
): Promise<CollectionItem | null> {
  await readyScope(scope);
  const currentRows = await sql<Parameters<typeof toCollectionItem>[0]>(
    `select id, collection_id, title, added_by, tag, status, notes, places, enrichment, cross_listed_from, created_at, updated_at
       from collection_items where scope = $1 and id = $2`,
    [scope, id],
  );
  const current = currentRows[0];
  if (!current) return null;
  const title = patch.title == null ? current.title : cleanText(patch.title, TITLE_MAX);
  if (!title) return null;
  const status = patch.status ?? current.status;
  if (status !== "Open" && status !== "Visited") return null;
  const rows = await sql<Parameters<typeof toCollectionItem>[0]>(
    `update collection_items set title = $3, tag = $4, notes = $5, status = $6, enrichment = $7::jsonb, updated_at = now()
      where scope = $1 and id = $2
      returning id, collection_id, title, added_by, tag, status, notes, places, enrichment, cross_listed_from, created_at, updated_at`,
    [
      scope,
      id,
      title,
      patch.tag == null ? current.tag : (cleanText(patch.tag, 40) ?? ""),
      patch.notes == null ? current.notes : (cleanText(patch.notes, TEXT_MAX) ?? ""),
      status,
      JSON.stringify(patch.enrichment ?? asJson(current.enrichment, {})),
    ],
  );
  return rows[0] ? toCollectionItem(rows[0]) : null;
}

export async function deleteCollectionItem(scope: BoardScope, id: string): Promise<boolean> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    "delete from collection_items where scope = $1 and id = $2 returning id",
    [scope, id],
  );
  return rows.length > 0;
}

function toEvent(row: {
  id: string;
  title: string;
  starts_at: Date | string;
  ends_at: Date | string | null;
  all_day: boolean;
  notes: string;
  task_id: string;
  created_at: Date | string;
  updated_at: Date | string;
}): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    startsAt: iso(row.starts_at) ?? new Date().toISOString(),
    endsAt: iso(row.ends_at),
    allDay: Boolean(row.all_day),
    notes: row.notes,
    taskId: row.task_id,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
  };
}

export async function listCalendar(scope: BoardScope): Promise<CalendarEvent[]> {
  await readyScope(scope);
  const rows = await sql<Parameters<typeof toEvent>[0]>(
    `select id, title, starts_at, ends_at, all_day, notes, task_id, created_at, updated_at
       from calendar_events where scope = $1 order by starts_at asc limit 500`,
    [scope],
  );
  return rows.map(toEvent);
}

function cleanWhen(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export async function createCalendarEvent(
  scope: BoardScope,
  input: { title: string; startsAt: string; endsAt?: string | null; allDay?: boolean; notes?: string; taskId?: string },
): Promise<CalendarEvent | { error: string }> {
  const title = cleanText(input.title, TITLE_MAX);
  const startsAt = cleanWhen(input.startsAt);
  if (!title || !startsAt) return { error: "Title and start time are required." };
  const endsAt = input.endsAt ? cleanWhen(input.endsAt) : null;
  if (input.endsAt && !endsAt) return { error: "End time is invalid." };
  await readyScope(scope);
  const rows = await sql<Parameters<typeof toEvent>[0]>(
    `insert into calendar_events (id, scope, title, starts_at, ends_at, all_day, notes, task_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning id, title, starts_at, ends_at, all_day, notes, task_id, created_at, updated_at`,
    [randomUUID(), scope, title, startsAt, endsAt, Boolean(input.allDay), cleanText(input.notes ?? "", TEXT_MAX) ?? "", input.taskId ?? ""],
  );
  return toEvent(rows[0]);
}

export async function updateCalendarEvent(
  scope: BoardScope,
  id: string,
  patch: { title?: string; startsAt?: string; endsAt?: string | null; allDay?: boolean; notes?: string },
): Promise<CalendarEvent | null> {
  await readyScope(scope);
  const currentRows = await sql<Parameters<typeof toEvent>[0]>(
    `select id, title, starts_at, ends_at, all_day, notes, task_id, created_at, updated_at
       from calendar_events where scope = $1 and id = $2`,
    [scope, id],
  );
  const current = currentRows[0] ? toEvent(currentRows[0]) : null;
  if (!current) return null;
  const title = patch.title == null ? current.title : cleanText(patch.title, TITLE_MAX);
  const startsAt = patch.startsAt == null ? current.startsAt : cleanWhen(patch.startsAt);
  if (!title || !startsAt) return null;
  const endsAt = patch.endsAt === undefined ? current.endsAt : patch.endsAt ? cleanWhen(patch.endsAt) : null;
  if (patch.endsAt && !endsAt) return null;
  const rows = await sql<Parameters<typeof toEvent>[0]>(
    `update calendar_events set title = $3, starts_at = $4, ends_at = $5, all_day = $6, notes = $7, updated_at = now()
      where scope = $1 and id = $2
      returning id, title, starts_at, ends_at, all_day, notes, task_id, created_at, updated_at`,
    [scope, id, title, startsAt, endsAt, patch.allDay ?? current.allDay, patch.notes == null ? current.notes : (cleanText(patch.notes, TEXT_MAX) ?? "")],
  );
  return rows[0] ? toEvent(rows[0]) : null;
}

export async function deleteCalendarEvent(scope: BoardScope, id: string): Promise<boolean> {
  await readyScope(scope);
  const rows = await sql<{ id: string }>(
    "delete from calendar_events where scope = $1 and id = $2 returning id",
    [scope, id],
  );
  return rows.length > 0;
}
