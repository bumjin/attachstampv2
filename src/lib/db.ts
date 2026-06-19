import fs from 'fs';
import Database from 'better-sqlite3';
import { DATA_DIR, DB_PATH } from './config';

let db: Database.Database | null = null;

const SCHEMA = `
create table if not exists users (
  id text primary key,
  username text not null unique,
  password_hash text not null,
  display_name text not null,
  active integer not null default 1,
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists roles (
  id text primary key,
  name text not null unique,
  created_at text not null default (datetime('now'))
);

create table if not exists user_roles (
  user_id text not null references users(id),
  role_id text not null references roles(id),
  primary key (user_id, role_id)
);

create table if not exists files (
  id text primary key,
  original_filename text not null,
  content_type text not null,
  size_bytes integer not null,
  storage_key text not null,
  sha256 text not null,
  uploaded_by text references users(id),
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists file_versions (
  id text primary key,
  file_id text not null references files(id),
  version_type text not null,
  storage_key text not null,
  sha256 text not null,
  created_at text not null default (datetime('now'))
);

create table if not exists seals (
  id text primary key,
  name text not null,
  image_storage_key text not null,
  image_sha256 text not null,
  active integer not null default 1,
  created_by text references users(id),
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists seal_applications (
  id text primary key,
  file_id text not null references files(id),
  seal_id text not null references seals(id),
  stamped_version_id text references file_versions(id),
  page_number integer not null,
  position_x real not null,
  position_y real not null,
  width real not null,
  height real not null,
  opacity real not null,
  rotation real not null,
  verification_code text not null,
  status text not null,
  requested_by text references users(id),
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists approvals (
  id text primary key,
  file_id text not null references files(id),
  seal_id text references seals(id),
  state text not null,
  title text not null,
  requested_by text references users(id),
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists approval_history (
  id text primary key,
  approval_id text not null references approvals(id),
  from_state text,
  to_state text not null,
  actor_id text references users(id),
  comment text,
  created_at text not null default (datetime('now'))
);

create table if not exists outbox_events (
  id text primary key,
  event_type text not null,
  aggregate_id text not null,
  payload text not null,
  status text not null,
  retry_count integer not null default 0,
  next_attempt_at text,
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists audit_logs (
  id text primary key,
  actor_id text references users(id),
  action text not null,
  target_type text not null,
  target_id text,
  result text not null,
  ip_address text,
  details_json text,
  created_at text not null default (datetime('now'))
);
`;

const SEED = `
insert or ignore into roles (id, name) values
('11111111-1111-1111-1111-111111111111', 'ADMIN'),
('22222222-2222-2222-2222-222222222222', 'APPROVER'),
('33333333-3333-3333-3333-333333333333', 'OPERATOR'),
('44444444-4444-4444-4444-444444444444', 'VIEWER');

insert or ignore into users (id, username, password_hash, display_name, active) values
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin', '$2a$10$lITVIySFs4VhdVdzAQdgmuP5xkAh9vC8YGOpZy1M8INw8O.aRIeAy', '시스템 관리자', 1);

insert or ignore into user_roles (user_id, role_id) values
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111'),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222'),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444');
`;

function initializeDatabase(database: Database.Database) {
  database.exec(SCHEMA);
  database.exec(SEED);
}

export function getDb() {
  if (!db) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeDatabase(db);
  }
  return db;
}
