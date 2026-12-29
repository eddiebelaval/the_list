alter table tasks add column if not exists space text not null default 'Us';
alter table tasks add column if not exists due_date date;
alter table tasks add column if not exists due_label text not null default '';
alter table tasks add column if not exists priority text not null default 'P2';
alter table tasks add column if not exists top_focus boolean not null default false;
alter table tasks add column if not exists next_move text not null default '';
alter table tasks add column if not exists prep text not null default '';
alter table tasks add column if not exists delegated_to text not null default '';
alter table tasks add column if not exists enrichment jsonb not null default '{}'::jsonb;
alter table tasks add column if not exists steps jsonb not null default '[]'::jsonb;

create table if not exists app_meta (
  scope text not null,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  primary key (scope, key)
);

create table if not exists store_items (
  id text primary key,
  scope text not null default 'production',
  name text not null,
  bucket text not null,
  checked boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text not null default '',
  constraint store_items_bucket_check check (bucket in ('Grocery', 'General Store', 'Specialty'))
);

create index if not exists store_items_scope_idx on store_items (scope, archived_at, bucket, name);

create table if not exists collections (
  scope text not null default 'production',
  id text not null,
  name text not null,
  description text not null default '',
  primary key (scope, id)
);

create table if not exists collection_items (
  id text primary key,
  scope text not null default 'production',
  collection_id text not null,
  title text not null,
  added_by text not null default '',
  tag text not null default '',
  status text not null default 'Open',
  notes text not null default '',
  places jsonb not null default '[]'::jsonb,
  enrichment jsonb not null default '{}'::jsonb,
  cross_listed_from text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collection_items_status_check check (status in ('Open', 'Visited'))
);

create index if not exists collection_items_scope_idx on collection_items (scope, collection_id, title);

create table if not exists calendar_events (
  id text primary key,
  scope text not null default 'production',
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  notes text not null default '',
  task_id text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists calendar_events_scope_idx on calendar_events (scope, starts_at);

insert into categories (scope, name) values
  ('production', 'Work/Projects'),
  ('production', 'Stop Scrolling'),
  ('production', 'BelaCruz'),
  ('production', 'Resonance 88'),
  ('production', 'The Astrologers Ephemeris'),
  ('production', 'Id8Labs'),
  ('production', 'Wealth Codes'),
  ('preview', 'Work/Projects'),
  ('preview', 'Stop Scrolling'),
  ('preview', 'BelaCruz'),
  ('preview', 'Resonance 88'),
  ('preview', 'The Astrologers Ephemeris'),
  ('preview', 'Id8Labs'),
  ('preview', 'Wealth Codes')
on conflict do nothing;
