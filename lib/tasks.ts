import { randomUUID } from "node:crypto";
import { sql } from "./db";
import {
  BUSINESS_CATEGORIES,
  DEFAULT_CATEGORIES,
  LIFE_CATEGORIES,
  RETIRED_CATEGORIES,
  HORIZONS,
  OWNERS,
  STATUSES,
  type BoardScope,
  type Horizon,
  type Owner,
  type Status,
  type Task,
  type TaskInput,
} from "./types";

const MAX_TASKS = 1000;
const TITLE_MAX = 200;
const NOTES_MAX = 2000;
const LINK_MAX = 500;
const CATEGORY_MAX = 40;

type TaskRow = {
  id: string;
  title: string;
  notes: string;
  link: string;
  horizon: Horizon;
  owner: Owner;
  category: string;
  status: Status;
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

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    link: row.link,
    horizon: row.horizon,
    owner: row.owner,
    category: row.category,
    status: row.status,
    createdAt: iso(row.created_at) ?? new Date().toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date().toISOString(),
    completedAt: iso(row.completed_at),
    createdBy: row.created_by,
    completedBy: row.completed_by,
  };
}

function isHorizon(value: unknown): value is Horizon {
  return typeof value === "string" && (HORIZONS as readonly string[]).includes(value);
}

function isOwner(value: unknown): value is Owner {
  return typeof value === "string" && (OWNERS as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is Status {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

function cleanText(value: unknown, max: number): string | null {
  if (value == null) return "";
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function cleanLink(value: unknown): string | null {
  const text = cleanText(value, LINK_MAX);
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

function cleanCategory(value: unknown): string | null {
  const text = cleanText(value, CATEGORY_MAX);
  if (text == null || text === "") return null;
  return text.replace(/\s+/g, " ");
}

export function parseTaskInput(body: unknown, partial: boolean): Partial<TaskInput> | { error: string } {
  if (body == null || typeof body !== "object") return { error: "Expected a JSON object." };
  const input = body as Record<string, unknown>;
  const next: Partial<TaskInput> = {};

  if (!partial || "title" in input) {
    const title = cleanText(input.title, TITLE_MAX);
    if (title == null || title === "") return { error: "Title is required." };
    next.title = title;
  }
  if (!partial || "notes" in input) {
    const notes = cleanText(input.notes ?? "", NOTES_MAX);
    if (notes == null) return { error: "Notes are too long." };
    next.notes = notes;
  }
  if (!partial || "link" in input) {
    const link = cleanLink(input.link ?? "");
    if (link == null) return { error: "Link must be an http or https URL." };
    next.link = link;
  }
  if (!partial || "horizon" in input) {
    if (!isHorizon(input.horizon)) return { error: "Horizon must be Day, Week, Month, or Year." };
    next.horizon = input.horizon;
  }
  if (!partial || "owner" in input) {
    if (!isOwner(input.owner)) return { error: "Owner must be Eddie, Estefany, or Both." };
    next.owner = input.owner;
  }
  if (!partial || "category" in input) {
    const category = cleanCategory(input.category);
    if (category == null) return { error: "Category is required." };
    next.category = category;
  }
  if (!partial || "status" in input) {
    const status = input.status ?? "Open";
    if (!isStatus(status)) return { error: "Status must be Open, In Progress, Waiting, or Done." };
    next.status = status;
  }

  return next;
}

async function ensureCategory(scope: BoardScope, name: string): Promise<void> {
  await sql(
    "insert into categories (scope, name) values ($1, $2) on conflict do nothing",
    [scope, name],
  );
}

export async function listCategories(scope: BoardScope): Promise<string[]> {
  for (const name of DEFAULT_CATEGORIES) {
    await ensureCategory(scope, name);
  }
  const rows = await sql<{ name: string }>(
    "select name from categories where scope = $1 order by created_at asc, name asc",
    [scope],
  );
  const used = new Set(
    (
      await sql<{ category: string }>(
        "select distinct category from tasks where scope = $1 and archived_at is null",
        [scope],
      )
    ).map((row) => row.category.toLowerCase()),
  );
  const builtin = new Set(DEFAULT_CATEGORIES.map((name) => name.toLowerCase()));
  const retired = new Set(RETIRED_CATEGORIES.map((name) => name.toLowerCase()));
  const custom: string[] = [];
  const seen = new Set<string>();
  for (const name of rows.map((row) => row.name)) {
    const key = name.toLowerCase();
    if (builtin.has(key) || seen.has(key)) continue;
    if (retired.has(key) && !used.has(key)) continue;
    seen.add(key);
    custom.push(name);
  }
  return [...BUSINESS_CATEGORIES, ...LIFE_CATEGORIES, ...custom];
}

export async function listTasks(scope: BoardScope): Promise<Task[]> {
  const rows = await sql<TaskRow>(
    `select id, title, notes, link, horizon, owner, category, status,
            created_at, updated_at, completed_at, created_by, completed_by
       from tasks
      where scope = $1 and archived_at is null
      order by updated_at desc
      limit $2`,
    [scope, MAX_TASKS],
  );
  return rows.map(toTask);
}

export async function createTask(
  scope: BoardScope,
  input: TaskInput,
  createdBy: string,
): Promise<Task | { error: string; status: number }> {
  const count = await sql<{ n: string | number }>(
    "select count(*)::int as n from tasks where scope = $1 and archived_at is null",
    [scope],
  );
  if (Number(count[0]?.n ?? 0) >= MAX_TASKS) {
    return { error: "The list is full.", status: 409 };
  }

  await ensureCategory(scope, input.category);
  const id = randomUUID();
  const done = input.status === "Done";
  const rows = await sql<TaskRow>(
    `insert into tasks (
        id, scope, title, notes, link, horizon, owner, category, status,
        completed_at, created_by, completed_by
      ) values (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        case when $10 then now() else null end, $11, case when $10 then $11 else '' end
      )
      returning id, title, notes, link, horizon, owner, category, status,
                created_at, updated_at, completed_at, created_by, completed_by`,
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
  const existing = await sql<TaskRow>(
    `select id, title, notes, link, horizon, owner, category, status,
            created_at, updated_at, completed_at, created_by, completed_by
       from tasks
      where scope = $1 and id = $2 and archived_at is null`,
    [scope, id],
  );
  const current = existing[0];
  if (!current) return { error: "Task not found.", status: 404 };

  const next: TaskInput = {
    title: patch.title ?? current.title,
    notes: patch.notes ?? current.notes,
    link: patch.link ?? current.link,
    horizon: patch.horizon ?? current.horizon,
    owner: patch.owner ?? current.owner,
    category: patch.category ?? current.category,
    status: patch.status ?? current.status,
  };
  await ensureCategory(scope, next.category);

  const becameDone = next.status === "Done" && current.status !== "Done";
  const leftDone = next.status !== "Done" && current.status === "Done";
  const rows = await sql<TaskRow>(
    `update tasks
        set title = $3,
            notes = $4,
            link = $5,
            horizon = $6,
            owner = $7,
            category = $8,
            status = $9,
            updated_at = now(),
            completed_at = case
              when $10 then now()
              when $11 then null
              else completed_at
            end,
            completed_by = case
              when $10 then $12
              when $11 then ''
              else completed_by
            end
      where scope = $1 and id = $2 and archived_at is null
      returning id, title, notes, link, horizon, owner, category, status,
                created_at, updated_at, completed_at, created_by, completed_by`,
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
      becameDone,
      leftDone,
      actor,
    ],
  );
  if (!rows[0]) return { error: "Task not found.", status: 404 };
  return toTask(rows[0]);
}

export async function deleteTask(scope: BoardScope, id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "delete from tasks where scope = $1 and id = $2 returning id",
    [scope, id],
  );
  return rows.length > 0;
}

export async function archiveDone(
  scope: BoardScope,
  filters: { owner?: Owner; horizon?: Horizon } = {},
): Promise<number> {
  const rows = await sql<{ id: string }>(
    `update tasks
        set archived_at = now(), updated_at = now()
      where scope = $1
        and status = 'Done'
        and archived_at is null
        and ($2::text is null or owner = $2)
        and ($3::text is null or horizon = $3)
      returning id`,
    [scope, filters.owner ?? null, filters.horizon ?? null],
  );
  return rows.length;
}

export function readId(body: unknown, url: URL): string | null {
  if (body && typeof body === "object" && "id" in body && typeof (body as { id: unknown }).id === "string") {
    const id = (body as { id: string }).id.trim();
    if (id) return id;
  }
  const queryId = url.searchParams.get("id")?.trim() ?? "";
  return queryId || null;
}
