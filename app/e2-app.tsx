"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import {
  BUSINESS_CATEGORIES,
  HORIZONS,
  LIFE_CATEGORIES,
  OWNERS,
  PRIORITIES,
  STATUSES,
  STORE_BUCKETS,
  type BoardState,
  type CalendarEvent,
  type CollectionItem,
  type Horizon,
  type Owner,
  type Priority,
  type Space,
  type Status,
  type StoreBucket,
  type StoreItem,
  type Task,
  type TaskStep,
} from "../lib/types";

type Tab = "Tasks" | "Store" | "The Well" | "Restaurants" | "Destinations";
type TimeView = Horizon | "Week cal" | "Month cal";

const TABS: Tab[] = ["Tasks", "Store", "The Well", "Restaurants", "Destinations"];
const SPACES: { id: Space | "All"; label: string }[] = [
  { id: "Us", label: "Us" },
  { id: "Eddie", label: "Eddie" },
  { id: "Estefany", label: "Estefany" },
  { id: "All", label: "All" },
];
const POLL_MS = 3000;
const TOP_CAP = 5;

function todayEt(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function ownerClass(owner: Owner): string {
  if (owner === "Eddie") return "owner-eddie";
  if (owner === "Estefany") return "owner-estefany";
  return "owner-us";
}

function priorityRank(priority: Priority): number {
  return priority === "P1" ? 0 : priority === "P2" ? 1 : 2;
}

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === "Done" ? 1 : 0;
    const bDone = b.status === "Done" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const priority = priorityRank(a.priority) - priorityRank(b.priority);
    if (priority !== 0) return priority;
    return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  });
}

function dueTone(task: Task, today: string): string {
  if (!task.dueDate || task.status === "Done") return "";
  if (task.dueDate < today) return "overdue";
  const tomorrow = new Date(`${today}T12:00:00-05:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const next = tomorrow.toISOString().slice(0, 10);
  if (task.dueDate <= next) return "soon";
  return "";
}

function linksOf(task: Task): { label: string; href: string }[] {
  const links = task.enrichment.links;
  if (!links || typeof links !== "object") return [];
  return Object.entries(links as Record<string, unknown>)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && /^https?:\/\//.test(entry[1]))
    .map(([label, href]) => ({ label, href }));
}

function phoneOf(task: Task): string {
  const tel = task.enrichment.tel;
  if (typeof tel === "string" && /^tel:\+?[0-9]+$/.test(tel)) return tel;
  const phone = task.enrichment.phone;
  if (typeof phone !== "string") return "";
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

function mapHref(lat?: number, lng?: number, address?: string): string {
  if (typeof lat === "number" && typeof lng === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  if (address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return "";
}

function collectionId(tab: Tab): string {
  if (tab === "The Well") return "the-well";
  if (tab === "Restaurants") return "restaurants";
  return "destinations";
}

export function E2App() {
  const [state, setState] = useState<BoardState | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [sync, setSync] = useState("Opening");
  const [tab, setTab] = useState<Tab>("Tasks");
  const [space, setSpace] = useState<Space | "All">("All");
  const [timeView, setTimeView] = useState<TimeView>("Day");
  const [hideDone, setHideDone] = useState(false);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [composer, setComposer] = useState(false);
  const [undoIds, setUndoIds] = useState<string[]>([]);
  const today = todayEt();

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (response.status === 401) {
        setLocked(true);
        return;
      }
      if (!response.ok) throw new Error("Could not refresh.");
      const payload = (await response.json()) as BoardState;
      setLocked(false);
      setState(payload);
      setOpenTask((current) => (current ? payload.tasks.find((task) => task.id === current.id) ?? null : null));
      setSync("Synced");
      setError("");
    } catch {
      setSync("Offline");
      setError("Could not refresh the list.");
    }
  }, []);

  useEffect(() => {
    const start = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  async function send(url: string, method: string, body?: unknown): Promise<boolean> {
    setSync("Saving");
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) throw new Error("Save failed");
      await refresh();
      return true;
    } catch {
      setSync("Save failed");
      setError("That change did not save. The list was restored.");
      await refresh();
      return false;
    }
  }

  async function patchTask(task: Task, patch: Partial<Task>) {
    setState((current) =>
      current
        ? { ...current, tasks: current.tasks.map((item) => (item.id === task.id ? { ...item, ...patch } : item)) }
        : current,
    );
    await send(`/api/tasks/${task.id}`, "PATCH", patch);
  }

  const tasks = useMemo(() => state?.tasks ?? [], [state]);
  const visible = useMemo(() => {
    return sortTasks(
      tasks.filter((task) => {
        if (hideDone && task.status === "Done") return false;
        if (space !== "All" && task.space !== space && !(space === "Us" && task.owner === "Both")) return false;
        if (timeView === "Day" || timeView === "Week" || timeView === "Month" || timeView === "Year") {
          if (task.horizon !== timeView) return false;
        }
        return true;
      }),
    );
  }, [tasks, hideDone, space, timeView]);

  const topFocus = useMemo(() => {
    const pool = tasks.filter((task) => task.topFocus && task.status !== "Done" && task.horizon === "Day");
    const picked: Task[] = [];
    for (const person of ["Eddie", "Estefany"] as const) {
      picked.push(...sortTasks(pool.filter((task) => task.owner === person || task.owner === "Both")).slice(0, TOP_CAP));
    }
    const seen = new Set<string>();
    return picked.filter((task) => (seen.has(task.id) ? false : (seen.add(task.id), true)));
  }, [tasks]);

  if (locked) {
    return (
      <main className="shell">
        <p className="kicker">Eddie + Estefany</p>
        <h1>the_list_e2</h1>
        <section className="empty">
          <h2>This list stays with the two of you.</h2>
          <p>Open the_list_e2 from Grok Bot so the board can see who is signed in.</p>
        </section>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="shell">
        <p className="kicker">Eddie + Estefany</p>
        <h1>the_list_e2</h1>
        <p className="muted">Opening the list…</p>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="kicker">Eddie + Estefany</p>
          <h1>the_list_e2</h1>
        </div>
        <p className="sync" data-sync={sync}>
          {sync}
          <span>{state.viewer.name}</span>
        </p>
      </header>

      <nav className="tabs" aria-label="Sections">
        {TABS.map((item) => (
          <button key={item} type="button" className={tab === item ? "chip active" : "chip"} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </nav>

      {error ? <p className="error">{error}</p> : null}

      <div className="layout">
        <main className="main">
          {tab === "Tasks" ? (
            <>
              <nav className="spaces" aria-label="Space">
                {SPACES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={space === item.id ? "chip active" : "chip"}
                    onClick={() => setSpace(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
              <nav className="times" aria-label="Time">
                {HORIZONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={timeView === item ? "chip active" : "chip"}
                    onClick={() => setTimeView(item)}
                  >
                    {item}
                  </button>
                ))}
                <button type="button" className={timeView === "Week cal" ? "chip active" : "chip"} onClick={() => setTimeView("Week cal")}>
                  Week cal
                </button>
                <button type="button" className={timeView === "Month cal" ? "chip active" : "chip"} onClick={() => setTimeView("Month cal")}>
                  Month cal
                </button>
              </nav>

              {timeView === "Week cal" || timeView === "Month cal" ? (
                <CalendarPanel
                  mode={timeView === "Week cal" ? "week" : "month"}
                  today={today}
                  events={state.calendar}
                  tasks={tasks}
                  onSave={(event) => void send("/api/calendar", event.id ? "PATCH" : "POST", event)}
                  onDelete={(id) => void send("/api/calendar", "DELETE", { id })}
                />
              ) : (
                <>
                  <section className="bluf">
                    <div className="section-head">
                      <h2>Top focus</h2>
                      <p className="meta">Day · up to {TOP_CAP} each</p>
                    </div>
                    {topFocus.length === 0 ? <p className="muted">No Day focus items right now.</p> : null}
                    <div className="split">
                      <FocusColumn title="Eddie" tasks={topFocus.filter((task) => task.owner !== "Estefany")} today={today} onOpen={setOpenTask} onToggle={(task) => void patchTask(task, { status: task.status === "Done" ? "Open" : "Done" })} />
                      <FocusColumn title="Estefany" tasks={topFocus.filter((task) => task.owner !== "Eddie")} today={today} onOpen={setOpenTask} onToggle={(task) => void patchTask(task, { status: task.status === "Done" ? "Open" : "Done" })} />
                    </div>
                  </section>

                  <section>
                    <div className="section-head">
                      <h2>{timeView}</h2>
                      <div className="row-actions">
                        <button type="button" className="text-btn" onClick={() => setHideDone((value) => !value)}>
                          {hideDone ? "Show done" : "Hide done"}
                        </button>
                        <button type="button" className="text-btn" onClick={() => void send("/api/tasks", "PATCH", { archiveDone: true })}>
                          Clear completed
                        </button>
                      </div>
                    </div>
                    <div className="split">
                      <TaskColumn title="Eddie" tasks={visible.filter((task) => task.owner === "Eddie" || (space !== "All" && task.owner === "Both"))} today={today} onOpen={setOpenTask} onToggle={(task) => void patchTask(task, { status: task.status === "Done" ? "Open" : "Done" })} />
                      <TaskColumn title="Estefany" tasks={visible.filter((task) => task.owner === "Estefany" || (space !== "All" && task.owner === "Both"))} today={today} onOpen={setOpenTask} onToggle={(task) => void patchTask(task, { status: task.status === "Done" ? "Open" : "Done" })} />
                    </div>
                    {space === "All" || space === "Us" ? (
                      <TaskColumn title="Us" tasks={visible.filter((task) => task.owner === "Both")} today={today} onOpen={setOpenTask} onToggle={(task) => void patchTask(task, { status: task.status === "Done" ? "Open" : "Done" })} />
                    ) : null}
                  </section>
                </>
              )}
            </>
          ) : null}

          {tab === "Store" ? (
            <StorePanel
              items={state.storeList}
              onAdd={(name, bucket) => void send("/api/store-list", "POST", { name, bucket })}
              onCheck={(item) => {
                setState((current) =>
                  current
                    ? { ...current, storeList: current.storeList.map((row) => (row.id === item.id ? { ...row, checked: !row.checked } : row)) }
                    : current,
                );
                void send(`/api/store-list/${item.id}`, "PATCH", { checked: !item.checked });
              }}
              onClear={() => {
                const ids = state.storeList.filter((item) => item.checked).map((item) => item.id);
                setState((current) => (current ? { ...current, storeList: current.storeList.filter((item) => !item.checked) } : current));
                void send("/api/store-list/clear-checked", "POST", {}).then((ok) => {
                  if (ok) setUndoIds(ids);
                });
              }}
            />
          ) : null}

          {tab === "The Well" || tab === "Restaurants" || tab === "Destinations" ? (
            <CollectionPanel
              collection={state.collections.find((item) => item.id === collectionId(tab))}
              onAdd={(title, tag) => void send("/api/collections", "POST", { collectionId: collectionId(tab), title, tag })}
              onPatch={(id, patch) => void send("/api/collections", "PATCH", { id, ...patch })}
            />
          ) : null}
        </main>

        <aside className="sidebar">
          <StorePanel
            items={state.storeList}
            onAdd={(name, bucket) => void send("/api/store-list", "POST", { name, bucket })}
            onCheck={(item) => {
              setState((current) =>
                current
                  ? { ...current, storeList: current.storeList.map((row) => (row.id === item.id ? { ...row, checked: !row.checked } : row)) }
                  : current,
              );
              void send(`/api/store-list/${item.id}`, "PATCH", { checked: !item.checked });
            }}
            onClear={() => {
              const ids = state.storeList.filter((item) => item.checked).map((item) => item.id);
              setState((current) => (current ? { ...current, storeList: current.storeList.filter((item) => !item.checked) } : current));
              void send("/api/store-list/clear-checked", "POST", {}).then((ok) => {
                if (ok) setUndoIds(ids);
              });
            }}
          />
        </aside>
      </div>

      <footer className="footer">
        <p>Eddie and Estefany · saved for both phones</p>
        <button type="button" className="primary" onClick={() => setComposer(true)}>
          Add task
        </button>
      </footer>

      {undoIds.length > 0 ? (
        <div className="toast">
          <span>Checked items cleared.</span>
          <button
            type="button"
            onClick={() => {
              void send("/api/store-list/clear-checked", "POST", { restore: undoIds });
              setUndoIds([]);
            }}
          >
            Undo
          </button>
        </div>
      ) : null}

      {composer ? (
        <TaskComposer
          defaultOwner={state.viewer.defaultOwner}
          today={today}
          onClose={() => setComposer(false)}
          onSave={async (body) => {
            const ok = await send("/api/tasks", "POST", body);
            if (ok) setComposer(false);
          }}
        />
      ) : null}

      {openTask ? (
        <TaskDetail
          key={openTask.id}
          task={openTask}
          onClose={() => setOpenTask(null)}
          onSave={(patch) => void patchTask(openTask, patch)}
          onDelete={() => {
            void send(`/api/tasks/${openTask.id}`, "DELETE");
            setOpenTask(null);
          }}
        />
      ) : null}
    </div>
  );
}

function FocusColumn({
  title,
  tasks,
  today,
  onOpen,
  onToggle,
}: {
  title: string;
  tasks: Task[];
  today: string;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
}) {
  return (
    <section className="column">
      <h3>{title}</h3>
      {tasks.length === 0 ? <p className="muted">Nothing in focus.</p> : null}
      {tasks.map((task) => (
        <TaskCard key={task.id} task={task} today={today} onOpen={onOpen} onToggle={onToggle} />
      ))}
    </section>
  );
}

function TaskColumn(props: {
  title: string;
  tasks: Task[];
  today: string;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
}) {
  return <FocusColumn {...props} />;
}

function TaskCard({
  task,
  today,
  onOpen,
  onToggle,
}: {
  task: Task;
  today: string;
  onOpen: (task: Task) => void;
  onToggle: (task: Task) => void;
}) {
  return (
    <article className={`card ${ownerClass(task.owner)} ${task.status === "Done" ? "done" : ""} priority-${task.priority.toLowerCase()}`}>
      <button type="button" className={task.status === "Done" ? "check on" : "check"} aria-label={task.status === "Done" ? "Mark open" : "Mark done"} onClick={() => onToggle(task)}>
        {task.status === "Done" ? "✓" : ""}
      </button>
      <button type="button" className="card-body" onClick={() => onOpen(task)}>
        <strong>{task.title}</strong>
        <span className="meta">
          {task.priority} · {task.status} · {task.category}
        </span>
        {task.dueDate ? <span className={`due ${dueTone(task, today)}`}>{task.dueLabel || task.dueDate}</span> : null}
      </button>
    </article>
  );
}

function StorePanel({
  items,
  onAdd,
  onCheck,
  onClear,
}: {
  items: StoreItem[];
  onAdd: (name: string, bucket: StoreBucket) => void;
  onCheck: (item: StoreItem) => void;
  onClear: () => void;
}) {
  const [name, setName] = useState("");
  const [bucket, setBucket] = useState<StoreBucket>("Grocery");
  return (
    <section className="store">
      <div className="section-head">
        <h2>Store List</h2>
        <button type="button" className="text-btn" onClick={onClear}>
          Clear checked
        </button>
      </div>
      <form
        className="store-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          onAdd(name.trim(), bucket);
          setName("");
        }}
      >
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Add item" maxLength={80} />
        <select value={bucket} onChange={(event) => setBucket(event.target.value as StoreBucket)}>
          {STORE_BUCKETS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button type="submit" className="primary">
          Add
        </button>
      </form>
      {STORE_BUCKETS.map((group) => (
        <div key={group} className="bucket">
          <h3>{group}</h3>
          {items.filter((item) => item.bucket === group).length === 0 ? <p className="muted">Nothing here.</p> : null}
          {items
            .filter((item) => item.bucket === group)
            .map((item) => (
              <label key={item.id} className={item.checked ? "store-item checked" : "store-item"}>
                <input type="checkbox" checked={item.checked} onChange={() => onCheck(item)} />
                <span>{item.name}</span>
              </label>
            ))}
        </div>
      ))}
    </section>
  );
}

function CollectionPanel({
  collection,
  onAdd,
  onPatch,
}: {
  collection: BoardState["collections"][number] | undefined;
  onAdd: (title: string, tag: string) => void;
  onPatch: (id: string, patch: { notes?: string; status?: "Open" | "Visited" }) => void;
}) {
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("");
  if (!collection) return <p className="muted">This collection is empty.</p>;
  return (
    <section>
      <div className="section-head">
        <h2>{collection.name}</h2>
        <p className="meta">{collection.description}</p>
      </div>
      <form
        className="store-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          onAdd(title.trim(), tag.trim());
          setTitle("");
          setTag("");
        }}
      >
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Add a spot" maxLength={200} />
        <input value={tag} onChange={(event) => setTag(event.target.value)} placeholder="Tag" maxLength={40} />
        <button type="submit" className="primary">
          Add
        </button>
      </form>
      <div className="collection-grid">
        {collection.items.map((item) => (
          <CollectionCard key={item.id} item={item} onPatch={onPatch} />
        ))}
      </div>
    </section>
  );
}

function CollectionCard({
  item,
  onPatch,
}: {
  item: CollectionItem;
  onPatch: (id: string, patch: { notes?: string; status?: "Open" | "Visited" }) => void;
}) {
  const [notes, setNotes] = useState(item.notes);
  const pin = typeof item.enrichment.pin === "string" ? item.enrichment.pin : "";
  const lat = typeof item.enrichment.lat === "number" ? item.enrichment.lat : undefined;
  const lng = typeof item.enrichment.lng === "number" ? item.enrichment.lng : undefined;
  const map = mapHref(lat, lng, pin);
  return (
    <article className="spot">
      <div className="section-head">
        <h3>{item.title}</h3>
        <button type="button" className={item.status === "Visited" ? "chip active" : "chip"} onClick={() => onPatch(item.id, { status: item.status === "Visited" ? "Open" : "Visited" })}>
          {item.status === "Visited" ? "Visited" : "Mark visited"}
        </button>
      </div>
      <p className="meta">
        {item.tag}
        {item.addedBy ? ` · ${item.addedBy}` : ""}
      </p>
      {map ? (
        <a href={map} target="_blank" rel="noreferrer">
          Map
        </a>
      ) : null}
      {item.places.map((place) => {
        const href = mapHref(place.lat, place.lng, place.address);
        const photo = place.photo && /^(https?:\/\/|\/)/.test(place.photo) ? place.photo : "";
        return (
          <div key={place.name} className="place">
            {photo ? <img src={photo} alt="" /> : null}
            <strong>{place.name}</strong>
            {place.address ? <p>{place.address}</p> : null}
            {place.hours ? <p className="meta">{place.hours}</p> : null}
            <p className="links">
              {href ? (
                <a href={href} target="_blank" rel="noreferrer">
                  Map
                </a>
              ) : null}
              {place.website && /^https?:\/\//.test(place.website) ? (
                <a href={place.website} target="_blank" rel="noreferrer">
                  Site
                </a>
              ) : null}
              {place.phone ? <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`}>{place.phone}</a> : null}
            </p>
          </div>
        );
      })}
      <textarea
        value={notes}
        rows={3}
        onChange={(event) => setNotes(event.target.value)}
        onBlur={() => {
          if (notes !== item.notes) onPatch(item.id, { notes });
        }}
      />
    </article>
  );
}

function CalendarPanel({
  mode,
  today,
  events,
  tasks,
  onSave,
  onDelete,
}: {
  mode: "week" | "month";
  today: string;
  events: CalendarEvent[];
  tasks: Task[];
  onSave: (event: { id?: string; title: string; startsAt: string; endsAt?: string; notes?: string }) => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState(`${today}T10:00`);
  const start = new Date(`${today}T12:00:00-05:00`);
  const days = mode === "week" ? 7 : 35;
  if (mode === "week") start.setDate(start.getDate() - start.getDay());
  else start.setDate(1 - start.getDay());
  const cells = Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  });
  return (
    <section>
      <div className="section-head">
        <h2>{mode === "week" ? "Week calendar" : "Month calendar"}</h2>
      </div>
      <form
        className="store-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          onSave({ title: title.trim(), startsAt: new Date(startsAt).toISOString() });
          setTitle("");
        }}
      >
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Event title" />
        <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
        <button type="submit" className="primary">
          Add event
        </button>
      </form>
      <div className={mode === "week" ? "week-grid" : "month-grid"}>
        {cells.map((day) => {
          const dayEvents = events.filter((event) => event.startsAt.slice(0, 10) === day || localDay(event.startsAt) === day);
          const dues = tasks.filter((task) => task.dueDate === day && task.status !== "Done");
          return (
            <div key={day} className={day === today ? "cal-day today" : "cal-day"}>
              <p className="meta">{day.slice(5)}</p>
              {dayEvents.map((event) => (
                <div key={event.id} className="cal-event">
                  <strong>{event.title}</strong>
                  <span className="meta">{formatTime(event.startsAt)}</span>
                  <button type="button" className="text-btn" onClick={() => onDelete(event.id)}>
                    Delete
                  </button>
                </div>
              ))}
              {dues.map((task) => (
                <p key={task.id} className="due-line">
                  Due · {task.title}
                </p>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function localDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function TaskComposer({
  defaultOwner,
  today,
  onClose,
  onSave,
}: {
  defaultOwner: Owner;
  today: string;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  return (
    <div className="modal" role="dialog" aria-modal="true">
      <form
        className="sheet"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void onSave({
            title,
            owner: form.get("owner"),
            horizon: form.get("horizon"),
            category: form.get("category"),
            priority: form.get("priority"),
            dueDate: form.get("dueDate"),
            status: "Open",
            notes: "",
            link: "",
          });
        }}
      >
        <p className="kicker">Quick add</p>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs doing?" required />
        <label>
          Owner
          <select name="owner" defaultValue={defaultOwner}>
            {OWNERS.map((owner) => (
              <option key={owner}>{owner}</option>
            ))}
          </select>
        </label>
        <label>
          Horizon
          <select name="horizon" defaultValue="Day">
            {HORIZONS.map((horizon) => (
              <option key={horizon}>{horizon}</option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select name="category" defaultValue="Home">
            {[...BUSINESS_CATEGORIES, ...LIFE_CATEGORIES].map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue="P2">
            {PRIORITIES.map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input name="dueDate" type="date" defaultValue={today} required />
        </label>
        <div className="row-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="primary">
            Add
          </button>
        </div>
      </form>
    </div>
  );
}

function TaskDetail({
  task,
  onClose,
  onSave,
  onDelete,
}: {
  task: Task;
  onClose: () => void;
  onSave: (patch: Partial<Task>) => void;
  onDelete: () => void;
}) {
  const [notes, setNotes] = useState(task.notes);
  const [step, setStep] = useState("");
  const phone = phoneOf(task);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="task-title">
      <div className="sheet detail">
        <p className="kicker">
          {task.priority} · {task.owner === "Both" ? "Us" : task.owner}
        </p>
        <h2 id="task-title">{task.title}</h2>
        {task.nextMove ? (
          <section>
            <h3>Next move</h3>
            <p>{task.nextMove}</p>
          </section>
        ) : null}
        {task.prep ? (
          <section>
            <h3>Prep</h3>
            <p>{task.prep}</p>
          </section>
        ) : null}
        <p className="links">
          {linksOf(task).map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          ))}
          {phone ? <a href={phone}>Call</a> : null}
        </p>
        <section>
          <h3>Steps</h3>
          {task.steps.map((item) => (
            <label key={item.id} className="store-item">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() =>
                  onSave({
                    steps: task.steps.map((stepItem) => (stepItem.id === item.id ? { ...stepItem, done: !stepItem.done } : stepItem)),
                  })
                }
              />
              <span>{item.text}</span>
            </label>
          ))}
          <form
            className="store-add"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              if (!step.trim()) return;
              const next: TaskStep[] = [...task.steps, { id: crypto.randomUUID(), text: step.trim(), done: false }];
              onSave({ steps: next });
              setStep("");
            }}
          >
            <input value={step} onChange={(event) => setStep(event.target.value)} placeholder="Add a step" />
            <button type="submit" className="secondary">
              Add step
            </button>
          </form>
        </section>
        <label>
          Notes
          <textarea
            value={notes}
            rows={4}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => {
              if (notes !== task.notes) onSave({ notes });
            }}
          />
        </label>
        <div className="controls">
          <label>
            Priority
            <select value={task.priority} onChange={(event) => onSave({ priority: event.target.value as Priority })}>
              {PRIORITIES.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          </label>
          <label>
            Horizon
            <select value={task.horizon} onChange={(event) => onSave({ horizon: event.target.value as Horizon })}>
              {HORIZONS.map((horizon) => (
                <option key={horizon}>{horizon}</option>
              ))}
            </select>
          </label>
          <label>
            Due
            <input type="date" value={task.dueDate} onChange={(event) => onSave({ dueDate: event.target.value })} />
          </label>
          <label>
            Owner
            <select value={task.owner} onChange={(event) => onSave({ owner: event.target.value as Owner })}>
              {OWNERS.map((owner) => (
                <option key={owner}>{owner}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={task.status} onChange={(event) => onSave({ status: event.target.value as Status })}>
              {STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-actions">
          <button type="button" className="danger" onClick={onDelete}>
            Delete
          </button>
          <button type="button" className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
