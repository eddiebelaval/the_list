create table if not exists tasks (
  id text primary key,
  scope text not null default 'production',
  title text not null,
  notes text not null default '',
  link text not null default '',
  horizon text not null,
  owner text not null,
  category text not null,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by text not null default '',
  completed_by text not null default '',
  archived_at timestamptz,
  constraint tasks_horizon_check check (horizon in ('Day', 'Week', 'Month', 'Year')),
  constraint tasks_owner_check check (owner in ('Eddie', 'Estefany', 'Both')),
  constraint tasks_status_check check (status in ('Open', 'In Progress', 'Waiting', 'Done'))
);

create index if not exists tasks_scope_updated_idx on tasks (scope, updated_at desc);

create table if not exists categories (
  scope text not null default 'production',
  name text not null,
  created_at timestamptz not null default now(),
  primary key (scope, name)
);

insert into categories (scope, name) values
  ('production', 'Home'),
  ('production', 'Money/Bills'),
  ('production', 'Work/Projects'),
  ('production', 'Errands'),
  ('production', 'Health'),
  ('production', 'Personal/Us'),
  ('preview', 'Home'),
  ('preview', 'Money/Bills'),
  ('preview', 'Work/Projects'),
  ('preview', 'Errands'),
  ('preview', 'Health'),
  ('preview', 'Personal/Us')
on conflict do nothing;
