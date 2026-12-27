"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BUSINESS_CATEGORIES,
  DEFAULT_CATEGORIES,
  HORIZONS,
  LIFE_CATEGORIES,
  OWNERS,
  STATUSES,
  type Horizon,
  type Owner,
  type Status,
  type Task,
  type Viewer,
} from "../lib/types";

type HorizonTab = Horizon | "All";
type Space = "Us" | "Eddie" | "Estefany" | "All";

const SPACES: { id: Space; label: string; hint: string }[] = [
  { id: "Us", label: "Us", hint: "Shared" },
  { id: "Eddie", label: "Eddie", hint: "Personal" },
  { id: "Estefany", label: "Estefany", hint: "Personal" },
  { id: "All", label: "All", hint: "Everyone" },
];

const COLUMNS: { status: Status; label: string }[] = [
  { status: "Open", label: "Open" },
  { status: "In Progress", label: "In Progress" },
  { status: "Waiting", label: "Waiting" },
  { status: "Done", label: "Done" },
];

type BoardPayload = {
  tasks: Task[];
  categories: string[];
  viewer: Viewer;
};

const POLL_MS = 3000;

function relativeTime(iso: string): string {
  const delta = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.round(delta / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

function ownerLabel(owner: Owner): string {
  return owner === "Both" ? "Us" : owner;
}

function ownerForSpace(space: Space): Owner | null {
  if (space === "Us") return "Both";
  if (space === "Eddie") return "Eddie";
  if (space === "Estefany") return "Estefany";
  return null;
}

function laneId(status: Status): string {
  return `lane-${status.replace(/\s+/g, "-").toLowerCase()}`;
}

function customCategories(categories: string[]): string[] {
  const builtin = new Set(
    [...BUSINESS_CATEGORIES, ...LIFE_CATEGORIES].map((name) => name.toLowerCase()),
  );
  return categories.filter((name) => !builtin.has(name.toLowerCase()));
}

function CategoryChoices({
  categories,
  selected,
  onPick,
}: {
  categories: string[];
  selected: string;
  onPick: (category: string) => void;
}) {
  const custom = customCategories(categories);
  const groups = [
    { label: "Businesses", items: [...BUSINESS_CATEGORIES] },
    { label: "Life", items: [...LIFE_CATEGORIES] },
    ...(custom.length ? [{ label: "Custom", items: custom }] : []),
  ];
  return (
    <div className="category-groups">
      {groups.map((group) => (
        <div key={group.label} className="category-group">
          <p className="group-label">{group.label}</p>
          <div className="chip-row">
            {group.items.map((category) => (
              <button
                key={category}
                type="button"
                className={selected === category ? "chip active" : "chip"}
                onClick={() => onPick(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Board() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<string[]>([...DEFAULT_CATEGORIES]);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [locked, setLocked] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [ready, setReady] = useState(false);

  const [space, setSpace] = useState<Space>("Us");
  const [horizon, setHorizon] = useState<HorizonTab>("Day");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [activeColumn, setActiveColumn] = useState<Status>("Open");

  const [draftTitle, setDraftTitle] = useState("");
  const [draftOwner, setDraftOwner] = useState<Owner | null>(null);
  const [draftCategory, setDraftCategory] = useState("Home");
  const [customCategory, setCustomCategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  const [editing, setEditing] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStatus, setDropStatus] = useState<Status | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (response.status === 401) {
        setLocked(true);
        setReady(true);
        return;
      }
      if (!response.ok) throw new Error("Could not load the list.");
      const payload = (await response.json()) as BoardPayload;
      setLocked(false);
      setTasks(payload.tasks);
      setCategories(payload.categories.length ? payload.categories : [...DEFAULT_CATEGORIES]);
      setViewer(payload.viewer);
      setLoadError("");
    } catch {
      setLoadError("Could not refresh the list.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    const kickoff = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(kickoff);
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (horizon !== "All" && task.horizon !== horizon) return false;
      const spaceOwner = ownerForSpace(space);
      if (spaceOwner && task.owner !== spaceOwner) return false;
      if (categoryFilter !== "All" && task.category !== categoryFilter) return false;
      if (!needle) return true;
      return `${task.title} ${task.notes} ${task.category} ${task.owner}`.toLowerCase().includes(needle);
    });
  }, [tasks, space, horizon, categoryFilter, query]);

  const spaceOwner = ownerForSpace(space);
  const activeHorizon: Horizon = horizon === "All" ? "Day" : horizon;
  const selectedOwner = draftOwner ?? spaceOwner ?? "Both";
  const doneCount = visible.filter((task) => task.status === "Done").length;

  function columnTasks(status: Status): Task[] {
    return visible.filter((task) => task.status === status);
  }

  async function addTask(event: FormEvent) {
    event.preventDefault();
    const title = draftTitle.trim();
    if (!title || adding) return;
    const category = customCategory.trim() || draftCategory;
    setAdding(true);
    setFormError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          horizon: activeHorizon,
          owner: selectedOwner,
          category,
          status: "Open",
        }),
      });
      const payload = (await response.json()) as { task?: Task; error?: string };
      if (!response.ok || !payload.task) throw new Error(payload.error || "Could not add that.");
      setTasks((current) => [payload.task!, ...current.filter((task) => task.id !== payload.task!.id)]);
      setDraftTitle("");
      setCustomCategory("");
      setDraftOwner(null);
      setComposerOpen(false);
      if (!categories.some((name) => name.toLowerCase() === category.toLowerCase())) {
        setCategories((current) => [...current, category]);
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not add that.");
    } finally {
      setAdding(false);
    }
  }

  async function patchTask(id: string, patch: Partial<Task>) {
    const response = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const payload = (await response.json()) as { task?: Task; error?: string };
    if (!response.ok || !payload.task) throw new Error(payload.error || "Could not save that.");
    setTasks((current) => current.map((task) => (task.id === id ? payload.task! : task)));
    return payload.task;
  }

  async function moveTask(task: Task, status: Status) {
    if (task.status === status) return;
    setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status } : item)));
    try {
      await patchTask(task.id, { status });
    } catch {
      void refresh();
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setFormError("");
    try {
      await patchTask(editing.id, {
        title: String(form.get("title") ?? ""),
        notes: String(form.get("notes") ?? ""),
        link: String(form.get("link") ?? ""),
        horizon: String(form.get("horizon") ?? editing.horizon) as Horizon,
        owner: String(form.get("owner") ?? editing.owner) as Owner,
        category: String(form.get("category") ?? editing.category),
        status: String(form.get("status") ?? editing.status) as Status,
      });
      setEditing(null);
      void refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEditing() {
    if (!editing) return;
    setSaving(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: editing.id }),
      });
      if (!response.ok) throw new Error("Could not delete that.");
      setTasks((current) => current.filter((task) => task.id !== editing.id));
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not delete that.");
    } finally {
      setSaving(false);
    }
  }

  async function clearDone() {
    const response = await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        archiveDone: true,
        owner: spaceOwner ?? undefined,
        horizon: horizon === "All" ? undefined : horizon,
      }),
    });
    if (response.ok) void refresh();
  }

  function jumpTo(status: Status) {
    setActiveColumn(status);
    document.getElementById(laneId(status))?.scrollIntoView({
      behavior: "smooth",
      inline: "start",
      block: "nearest",
    });
  }

  useEffect(() => {
    if (!ready || locked) return;
    const board = boardRef.current;
    if (!board) return;

    function syncActiveColumn() {
      const scroller = boardRef.current;
      if (!scroller || window.matchMedia("(min-width: 900px)").matches) return;
      const boardLeft = scroller.getBoundingClientRect().left;
      let next: Status = "Open";
      let best = Number.POSITIVE_INFINITY;
      for (const column of COLUMNS) {
        const lane = document.getElementById(laneId(column.status));
        if (!lane) continue;
        const distance = Math.abs(lane.getBoundingClientRect().left - boardLeft);
        if (distance < best) {
          best = distance;
          next = column.status;
        }
      }
      setActiveColumn(next);
    }

    board.addEventListener("scroll", syncActiveColumn, { passive: true });
    return () => board.removeEventListener("scroll", syncActiveColumn);
  }, [ready, locked]);

  function onDragStart(event: DragEvent<HTMLElement>, task: Task) {
    event.dataTransfer.setData("text/plain", task.id);
    event.dataTransfer.effectAllowed = "move";
    setDraggingId(task.id);
  }

  function onDrop(event: DragEvent<HTMLElement>, status: Status) {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain") || draggingId;
    const task = tasks.find((item) => item.id === id);
    setDraggingId(null);
    setDropStatus(null);
    if (task) void moveTask(task, status);
  }

  if (!ready) {
    return (
      <main className="shell">
        <p className="kicker">Eddie + Estefany</p>
        <h1>the_list</h1>
        <p className="muted">Opening the list…</p>
      </main>
    );
  }

  if (locked) {
    return (
      <main className="shell">
        <p className="kicker">Eddie + Estefany</p>
        <h1>the_list</h1>
        <section className="empty">
          <h2>This list stays with the two of you.</h2>
          <p>Open the_list from Grok Bot so the board can see who is signed in.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="top">
        <div>
          <p className="kicker">Eddie + Estefany</p>
          <h1>the_list</h1>
        </div>
        <p className="meta viewer">{viewer?.name ?? "Signed in"}</p>
      </header>

      <nav className="spaces" aria-label="Space">
        {SPACES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={space === item.id ? "space active" : "space"}
            onClick={() => {
              setSpace(item.id);
              setDraftOwner(null);
            }}
          >
            <span>{item.label}</span>
            <small>{item.hint}</small>
          </button>
        ))}
      </nav>

      <nav className="horizons" aria-label="Time horizon">
        {(["Day", "Week", "Month", "Year", "All"] as HorizonTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            className={horizon === tab ? "chip active" : "chip"}
            onClick={() => setHorizon(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <label className="search">
        <span className="sr">Search</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the list"
          inputMode="search"
        />
      </label>

      <div className="categories" aria-label="Category filter">
        <button
          type="button"
          className={categoryFilter === "All" ? "chip active" : "chip"}
          onClick={() => setCategoryFilter("All")}
        >
          All categories
        </button>
        <CategoryChoices
          categories={categories}
          selected={categoryFilter}
          onPick={setCategoryFilter}
        />
      </div>

      <div className="toolbar">
        <p className="meta">
          {visible.length} shown · {visible.filter((task) => task.status !== "Done").length} open
        </p>
        {doneCount > 0 ? (
          <button type="button" className="text-btn" onClick={() => void clearDone()}>
            Clear done
          </button>
        ) : null}
      </div>

      <div className="column-jumps" aria-label="Jump to column">
        {COLUMNS.map((column) => (
          <button
            key={column.status}
            type="button"
            className={activeColumn === column.status ? "chip active" : "chip"}
            onClick={() => jumpTo(column.status)}
          >
            {column.label} <span className="count">{columnTasks(column.status).length}</span>
          </button>
        ))}
      </div>

      {loadError ? <p className="error">{loadError}</p> : null}

      {tasks.length === 0 ? (
        <section className="empty board-empty">
          <h2>Nothing on the list yet.</h2>
          <p>Add the first thing for today, this week, or further out. It will show up on both phones.</p>
        </section>
      ) : null}

      <div className="board" ref={boardRef}>
        {COLUMNS.map((column) => {
          const items = columnTasks(column.status);
          return (
            <section
              key={column.status}
              id={laneId(column.status)}
              className={dropStatus === column.status ? "lane drop" : "lane"}
              onDragOver={(event) => {
                event.preventDefault();
                setDropStatus(column.status);
              }}
              onDragLeave={() => setDropStatus((current) => (current === column.status ? null : current))}
              onDrop={(event) => onDrop(event, column.status)}
            >
              <header className="lane-head">
                <h2>{column.label}</h2>
                <p className="count">{items.length}</p>
              </header>
              {items.length === 0 ? (
                <p className="lane-empty">Nothing here.</p>
              ) : (
                <ul className="lane-list">
                  {items.map((task) => (
                    <li key={task.id}>
                      <article
                        className={draggingId === task.id ? "card dragging" : "card"}
                        draggable
                        onDragStart={(event) => onDragStart(event, task)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDropStatus(null);
                        }}
                      >
                        <div className="card-top">
                          <button
                            type="button"
                            className={task.status === "Done" ? "check on" : "check"}
                            aria-label={
                              task.status === "Done" ? `Mark ${task.title} open` : `Mark ${task.title} done`
                            }
                            onClick={() => void moveTask(task, task.status === "Done" ? "Open" : "Done")}
                          >
                            {task.status === "Done" ? "✓" : ""}
                          </button>
                          <button type="button" className="card-body" onClick={() => setEditing(task)}>
                            <span className="title">{task.title}</span>
                            <span className="tags">
                              {space === "All" ? (
                                <span className={task.owner === "Both" ? "owner-tag shared" : "owner-tag"}>
                                  {ownerLabel(task.owner)}
                                </span>
                              ) : null}
                              <span className="meta">
                                {task.horizon} · {task.category}
                              </span>
                            </span>
                            {task.notes ? <span className="notes">{task.notes}</span> : null}
                            <span className="meta">
                              {task.createdBy ? `Added by ${task.createdBy}` : "Added"} ·{" "}
                              {relativeTime(task.createdAt)}
                              {task.status === "Done" && task.completedBy ? ` · Done by ${task.completedBy}` : ""}
                            </span>
                          </button>
                        </div>
                        <div className="moves" aria-label={`Move ${task.title}`}>
                          {STATUSES.map((status) => (
                            <button
                              key={status}
                              type="button"
                              className={task.status === status ? "move active" : "move"}
                              onClick={() => void moveTask(task, status)}
                            >
                              {status === "In Progress" ? "Doing" : status}
                            </button>
                          ))}
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <div className={composerOpen ? "composer open" : "composer"}>
        {composerOpen ? (
          <form className="composer-sheet" onSubmit={(event) => void addTask(event)}>
            <p className="kicker">
              Quick add · {space === "All" ? "Us" : space} · {activeHorizon}
            </p>
            <input
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              placeholder="What needs doing?"
              autoFocus
              maxLength={200}
            />
            <div className="chip-row">
              {OWNERS.map((owner) => (
                <button
                  key={owner}
                  type="button"
                  className={selectedOwner === owner ? "chip active" : "chip"}
                  onClick={() => setDraftOwner(owner)}
                >
                  {ownerLabel(owner)}
                </button>
              ))}
            </div>
            <CategoryChoices
              categories={categories}
              selected={customCategory ? "" : draftCategory}
              onPick={(category) => {
                setDraftCategory(category);
                setCustomCategory("");
              }}
            />
            <input
              value={customCategory}
              onChange={(event) => setCustomCategory(event.target.value)}
              placeholder="Or type a new category"
              maxLength={40}
            />
            {formError ? <p className="error">{formError}</p> : null}
            <div className="composer-actions">
              <button type="button" className="secondary" onClick={() => setComposerOpen(false)}>
                Close
              </button>
              <button type="submit" className="primary" disabled={adding || !draftTitle.trim()}>
                Add
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="quick-add"
            onClick={() => {
              setDraftOwner(null);
              if (categoryFilter !== "All") setDraftCategory(categoryFilter);
              setComposerOpen(true);
            }}
          >
            Quick add{space === "All" ? "" : ` · ${space}`}
          </button>
        )}
      </div>

      {editing ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">
          <form className="sheet" onSubmit={(event) => void saveEdit(event)}>
            <p className="kicker">Edit item</p>
            <h2 id="edit-title">Change anything, then save.</h2>
            <label>
              Title
              <input name="title" defaultValue={editing.title} required maxLength={200} />
            </label>
            <label>
              Notes
              <textarea name="notes" defaultValue={editing.notes} rows={3} maxLength={2000} />
            </label>
            <label>
              Link
              <input name="link" defaultValue={editing.link} inputMode="url" placeholder="https://" />
            </label>
            <fieldset>
              <legend>Horizon</legend>
              <div className="chip-row">
                {HORIZONS.map((value) => (
                  <label key={value} className="choice">
                    <input type="radio" name="horizon" value={value} defaultChecked={editing.horizon === value} />
                    {value}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Space</legend>
              <div className="chip-row">
                {OWNERS.map((value) => (
                  <label key={value} className="choice">
                    <input type="radio" name="owner" value={value} defaultChecked={editing.owner === value} />
                    {ownerLabel(value)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Category</legend>
              <CategoryChoices
                categories={categories}
                selected={editing.category}
                onPick={(category) => setEditing({ ...editing, category })}
              />
              <input
                name="category"
                value={editing.category}
                onChange={(event) => setEditing({ ...editing, category: event.target.value })}
                maxLength={40}
                placeholder="Or type a custom category"
              />
            </fieldset>
            <fieldset>
              <legend>Status</legend>
              <div className="chip-row">
                {STATUSES.map((value) => (
                  <label key={value} className="choice">
                    <input type="radio" name="status" value={value} defaultChecked={editing.status === value} />
                    {value}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="meta">
              Added {relativeTime(editing.createdAt)}
              {editing.createdBy ? ` by ${editing.createdBy}` : ""}
            </p>
            {formError ? <p className="error">{formError}</p> : null}
            <div className="composer-actions">
              <button type="button" className="danger" onClick={() => void removeEditing()} disabled={saving}>
                Delete
              </button>
              <button type="button" className="secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="primary" disabled={saving}>
                Save
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  );
}
