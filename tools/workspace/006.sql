-- A journey is a sequence of expectations against one immutable revision.
-- Like a fixed comparison, it references an independently retained player.
create table aura_workspace.journey (
  id uuid primary key,
  feature text not null,
  design text not null,
  revision uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  layout text not null check (layout in ('phone', 'tablet')),
  scale integer not null check (scale in (100, 150)),
  renderer text not null,
  steps json not null check (json_array_length(steps) between 1 and 64),
  author text not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (feature, design, revision)
    references aura_workspace.revision(feature, design, revision)
);
