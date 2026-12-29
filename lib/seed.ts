import seedJson from "../data/the-list-seed.json";
import { sql } from "./db";
import type { BoardScope } from "./types";

const SEED_KEY = "seed_version";
const SEED_VERSION = "the_list_e2_v2";

type SeedPlace = {
  name?: string;
  address?: string;
  hours?: string;
  phone?: string;
  website?: string;
  lat?: number;
  lng?: number;
  photo?: string;
  note?: string;
};

type SeedItem = {
  id: string;
  title: string;
  owner: string;
  space?: string;
  horizon: string;
  dueDate?: string;
  dueLabel?: string;
  category: string;
  status: string;
  priority?: string;
  topFocus?: boolean;
  nextMove?: string;
  prep?: string;
  delegatedTo?: string;
  notes?: string;
  enrichment?: Record<string, unknown>;
};

type SeedCollectionItem = {
  id: string;
  title: string;
  addedBy?: string;
  tag?: string;
  status?: string;
  notes?: string;
  places?: SeedPlace[];
  enrichment?: Record<string, unknown>;
  farina?: Record<string, unknown>;
  crossListedFrom?: string;
};

type SeedFile = {
  items: SeedItem[];
  collections: { id: string; name: string; description?: string; items: SeedCollectionItem[] }[];
  groceryList?: { id?: string; name?: string; bucket?: string; checked?: boolean }[];
};

function spaceFor(owner: string, space?: string): string {
  if (space === "Us" || space === "Eddie" || space === "Estefany") return space;
  if (owner === "Eddie" || owner === "Estefany") return owner;
  return "Us";
}

export async function ensureSeed(scope: BoardScope): Promise<void> {
  const existing = await sql<{ value: string }>(
    "select value from app_meta where scope = $1 and key = $2",
    [scope, SEED_KEY],
  );
  if (existing[0]?.value === SEED_VERSION) return;

  const seed = seedJson as SeedFile;
  const prefix = scope === "preview" ? "preview:" : "";

  for (const item of seed.items) {
    const owner = item.owner === "Eddie" || item.owner === "Estefany" || item.owner === "Both" ? item.owner : "Both";
    const done = item.status === "Done";
    await sql(
      `insert into tasks (
          id, scope, title, notes, link, horizon, owner, category, status,
          space, due_date, due_label, priority, top_focus, next_move, prep, delegated_to,
          enrichment, steps, completed_at, created_by, completed_by
        ) values (
          $1, $2, $3, $4, '', $5, $6, $7, $8,
          $9, $10, $11, $12, $13, $14, $15, $16,
          $17::jsonb, '[]'::jsonb, case when $18 then now() else null end, 'seed', case when $18 then 'seed' else '' end
        )
        on conflict (id) do nothing`,
      [
        `${prefix}${item.id}`,
        scope,
        item.title,
        item.notes ?? "",
        item.horizon,
        owner,
        item.category,
        item.status,
        spaceFor(owner, item.space),
        item.dueDate ?? null,
        item.dueLabel ?? "",
        item.priority === "P1" || item.priority === "P3" ? item.priority : "P2",
        Boolean(item.topFocus),
        item.nextMove ?? "",
        item.prep ?? "",
        item.delegatedTo ?? "",
        JSON.stringify(item.enrichment ?? {}),
        done,
      ],
    );
  }

  for (const collection of seed.collections) {
    await sql(
      `insert into collections (scope, id, name, description)
       values ($1, $2, $3, $4)
       on conflict (scope, id) do nothing`,
      [scope, collection.id, collection.name, collection.description ?? ""],
    );
    for (const item of collection.items) {
      const enrichment = { ...(item.enrichment ?? {}) };
      if (item.farina) enrichment.farina = item.farina;
      await sql(
        `insert into collection_items (
            id, scope, collection_id, title, added_by, tag, status, notes, places, enrichment, cross_listed_from
          ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11)
          on conflict (id) do nothing`,
        [
          `${prefix}${item.id}`,
          scope,
          collection.id,
          item.title,
          item.addedBy ?? "",
          item.tag ?? "",
          item.status === "Visited" ? "Visited" : "Open",
          item.notes ?? "",
          JSON.stringify(item.places ?? []),
          JSON.stringify(enrichment),
          item.crossListedFrom ?? "",
        ],
      );
    }
  }

  for (const item of seed.groceryList ?? []) {
    if (!item.name) continue;
    const bucket =
      item.bucket === "General Store" || item.bucket === "Specialty" ? item.bucket : "Grocery";
    await sql(
      `insert into store_items (id, scope, name, bucket, checked, created_by)
       values ($1, $2, $3, $4, $5, 'seed')
       on conflict (id) do nothing`,
      [`${prefix}${item.id || `store-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}`, scope, item.name, bucket, Boolean(item.checked)],
    );
  }

  await sql(
    `insert into calendar_events (id, scope, title, starts_at, ends_at, all_day, notes, task_id)
     values ($1, $2, $3, $4, $5, false, $6, $7)
     on conflict (id) do nothing`,
    [
      `${prefix}event-rav4-service`,
      scope,
      "Toyota service: RAV4 oil change & tires",
      "2026-12-29T10:00:00-05:00",
      "2026-12-29T12:00:00-05:00",
      "RAV4 is at the shop. Pickup window 10:00 AM–12:00 PM ET.",
      `${prefix}item-002`,
    ],
  );

  await sql(
    `insert into app_meta (scope, key, value)
     values ($1, $2, $3)
     on conflict (scope, key) do update set value = excluded.value, updated_at = now()`,
    [scope, SEED_KEY, SEED_VERSION],
  );
}
