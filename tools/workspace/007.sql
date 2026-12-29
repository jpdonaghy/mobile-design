-- Pin the recordings themselves. Each already names a revision, ordered
-- checkpoints and a retained player. Neither side follows the working copy.
create table aura_workspace.journey_comparison (
  id uuid primary key,
  title text not null check (length(btrim(title)) between 1 and 120),
  journey_a uuid not null references aura_workspace.journey(id),
  journey_b uuid not null references aura_workspace.journey(id),
  author text not null,
  created_at timestamptz not null default clock_timestamp(),
  check (journey_a <> journey_b)
);

create table aura_workspace.journey_feedback (
  comparison uuid not null references aura_workspace.journey_comparison(id),
  request_id uuid primary key,
  side integer not null check (side in (0, 1)),
  step integer not null check (step between 1 and 64),
  -- The comparison view can differ from both original recording layouts.
  layout text not null check (layout in ('phone', 'tablet')),
  scale integer not null check (scale in (100, 150)),
  kind text not null check (kind in ('comment', 'approve', 'reject')),
  message text not null check (length(btrim(message)) between 1 and 2000),
  author text not null,
  created_at timestamptz not null default clock_timestamp()
);
create unique index journey_decision on aura_workspace.journey_feedback (comparison, side)
  where kind in ('approve', 'reject');
create unique index journey_choice on aura_workspace.journey_feedback (comparison)
  where kind = 'approve';
create index journey_feedback_thread on aura_workspace.journey_feedback (comparison, created_at, request_id);
