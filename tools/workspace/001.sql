-- The working library never feeds the static Gallery index. Published files
-- can be copied in, but saves only append to this local revision history.
create table aura_workspace.feature (
  id text primary key,
  name text not null,
  purpose text not null,
  brief text not null
);

create table aura_workspace.revision (
  feature text not null references aura_workspace.feature(id),
  design text not null,
  name text not null,
  number integer not null check (number > 0),
  revision uuid not null unique,
  request_id uuid not null unique,
  request_digest text not null,
  saved_at timestamptz not null default current_timestamp,
  author text not null,
  source json,
  domain text,
  -- Keep the editor's key order across a round trip, including nested layers.
  document json not null,
  primary key (feature, design, number)
);
