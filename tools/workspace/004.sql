-- A fixed comparison holds the two exact design revisions. Each revision
-- already owns its data, starting points, domain and immutable brief.
create table aura_workspace.review (
  id uuid primary key,
  title text not null check (length(btrim(title)) between 1 and 120),
  layout text not null check (layout in ('phone', 'tablet')),
  scale integer not null check (scale in (100, 150)),
  renderer text not null,
  author text not null,
  created_at timestamptz not null default clock_timestamp()
);

create table aura_workspace.review_side (
  review uuid not null references aura_workspace.review(id),
  side integer not null check (side in (0, 1)),
  feature text not null,
  design text not null,
  revision uuid not null,
  action text not null,
  point text,
  row_id text,
  person text,
  domain_version text not null,
  primary key (review, side),
  foreign key (feature, design, revision)
    references aura_workspace.revision(feature, design, revision)
);

-- Feedback follows the action within this comparison alone. A retry cannot
-- duplicate a comment or replace a decision already made by another author.
create table aura_workspace.review_feedback (
  review uuid not null,
  request_id uuid primary key,
  side integer not null,
  kind text not null check (kind in ('comment', 'approve', 'reject')),
  message text not null check (length(btrim(message)) between 1 and 2000),
  author text not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (review, side) references aura_workspace.review_side(review, side)
);
create unique index review_decision on aura_workspace.review_feedback (review, side)
  where kind in ('approve', 'reject');
create index review_feedback_thread on aura_workspace.review_feedback (review, created_at, request_id);
