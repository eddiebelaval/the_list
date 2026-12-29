import { readFile } from "node:fs/promises";

const SEED_KEY = "seed_version";
const SEED_VERSION = "the_list_e2_v4";

const CALENDAR_SEED = [
  ["event-duns", "Deadline · DUNS & Nav check (Eddie)", "2026-12-29T13:00:00-05:00", "2026-12-29T13:45:00-05:00", "item-003"],
  ["event-progressive", "Progressive auto payment ($139.16)", "2026-12-30T09:00:00-05:00", "2026-12-30T09:30:00-05:00", ""],
  ["event-banks", "Deadline · Business bank accounts (Eddie)", "2026-12-30T10:30:00-05:00", "2026-12-30T11:30:00-05:00", "item-012"],
  ["event-money-0101", "id8Labs · weekly money check-in", "2027-01-01T15:00:00-05:00", "2027-01-01T15:15:00-05:00", ""],
  ["event-cybertruck", "Deadline · Cybertruck test drive (Eddie)", "2027-01-02T11:30:00-05:00", "2027-01-02T12:30:00-05:00", "item-011"],
  ["event-money-0108", "id8Labs · weekly money check-in", "2027-01-08T15:00:00-05:00", "2027-01-08T15:15:00-05:00", ""],
  ["event-usbank", "Deadline · U.S. Bank $400 bonus promo ends", "2027-01-13T09:00:00-05:00", "2027-01-13T09:30:00-05:00", "item-012"],
  ["event-money-0115", "id8Labs · weekly money check-in", "2027-01-15T15:00:00-05:00", "2027-01-15T15:15:00-05:00", ""],
  ["event-money-0122", "id8Labs · weekly money check-in", "2027-01-22T15:00:00-05:00", "2027-01-22T15:15:00-05:00", ""],
  ["event-money-0129", "id8Labs · weekly money check-in", "2027-01-29T15:00:00-05:00", "2027-01-29T15:15:00-05:00", ""],
];

function spaceFor(owner, space) {
  if (space === "Us" || space === "Eddie" || space === "Estefany") return space;
  if (owner === "Eddie" || owner === "Estefany") return owner;
  return "Us";
}

async function seedScope(client, scope, seed) {
  const existing = await client.query("select value from app_meta where scope = $1 and key = $2", [scope, SEED_KEY]);
  if (existing.rows[0]?.value === SEED_VERSION) return;

  const prefix = scope === "preview" ? "preview:" : "";
  if (existing.rows[0]?.value === "the_list_e2_v2" || existing.rows[0]?.value === "the_list_e2_v3") {
    await backfillRich(client, scope, prefix);
    return;
  }

  for (const item of seed.items) {
    const owner = item.owner === "Eddie" || item.owner === "Estefany" || item.owner === "Both" ? item.owner : "Both";
    const done = item.status === "Done";
    await client.query(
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
    await client.query(
      `insert into collections (scope, id, name, description)
       values ($1, $2, $3, $4)
       on conflict (scope, id) do nothing`,
      [scope, collection.id, collection.name, collection.description ?? ""],
    );
    for (const item of collection.items) {
      const enrichment = { ...(item.enrichment ?? {}) };
      if (item.farina) enrichment.farina = item.farina;
      await client.query(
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

  await client.query(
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

  await backfillRich(client, scope, prefix);
}

async function backfillRich(client, scope, prefix) {
  const rich = JSON.parse(await readFile("data/rich-details.json", "utf8"));
  const ids = new Set([
    ...Object.keys(rich.TASK_ACTIONS),
    ...Object.keys(rich.TASK_FACTS),
    ...Object.keys(rich.TASK_STEPS),
    ...Object.keys(rich.TASK_HELP),
    ...Object.keys(rich.READINESS),
  ]);
  for (const bare of ids) {
    const id = `${prefix}${bare}`;
    const rows = await client.query("select enrichment, steps from tasks where scope = $1 and id = $2", [scope, id]);
    const row = rows.rows[0];
    if (!row) continue;
    const enrichment = typeof row.enrichment === "string" ? JSON.parse(row.enrichment) : { ...(row.enrichment ?? {}) };
    if (!Array.isArray(enrichment.actions) && rich.TASK_ACTIONS[bare]) enrichment.actions = rich.TASK_ACTIONS[bare];
    const factsAreStructured = Array.isArray(enrichment.facts) && enrichment.facts.every((fact) => fact && typeof fact === "object" && fact.label);
    if (!factsAreStructured && rich.TASK_FACTS[bare]) enrichment.facts = rich.TASK_FACTS[bare];
    if (typeof enrichment.help !== "string" && rich.TASK_HELP[bare]) enrichment.help = rich.TASK_HELP[bare];
    if (typeof enrichment.readiness !== "string" && rich.READINESS[bare]) enrichment.readiness = rich.READINESS[bare];
    const steps = typeof row.steps === "string" ? JSON.parse(row.steps) : row.steps;
    const empty = !Array.isArray(steps) || steps.length === 0;
    const nextSteps = empty
      ? (rich.TASK_STEPS[bare] ?? []).map((step, index) => ({
          id: `${bare}-step-${index}`,
          text: step.text,
          done: step.owner === "bot-done",
          owner: step.owner,
          botPrompt: step.botPrompt ?? "",
          cleared: false,
        }))
      : steps;
    await client.query(
      "update tasks set enrichment = $3::jsonb, steps = $4::jsonb where scope = $1 and id = $2",
      [scope, id, JSON.stringify(enrichment), JSON.stringify(nextSteps)],
    );
  }
  for (const event of CALENDAR_SEED) {
    await client.query(
      `insert into calendar_events (id, scope, title, starts_at, ends_at, all_day, notes, task_id)
       values ($1, $2, $3, $4, $5, false, '', $6)
       on conflict (id) do nothing`,
      [`${prefix}${event[0]}`, scope, event[1], event[2], event[3], event[4] ? `${prefix}${event[4]}` : ""],
    );
  }
  await client.query(
    `insert into app_meta (scope, key, value)
     values ($1, $2, $3)
     on conflict (scope, key) do update set value = excluded.value, updated_at = now()`,
    [scope, SEED_KEY, SEED_VERSION],
  );
}

export async function ensureSeedPg(client) {
  const seed = JSON.parse(await readFile("data/the-list-seed.json", "utf8"));
  await seedScope(client, "production", seed);
  await seedScope(client, "preview", seed);
}
