-- Submitted work is immutable and separate from saved designs. Only the
-- public registration labels are retained. A grant, key or credential
-- is never recovered by restoring these rows.
create table aura_workspace.proposal (
  id uuid primary key,
  workspace_id uuid not null references aura_workspace.workspace(id),
  feature text not null,
  design text not null,
  base_revision uuid not null,
  request_id uuid not null unique,
  request_digest text not null,
  grantor text not null,
  proposer text not null,
  profile text not null,
  client text not null,
  organization text not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  operations json not null check (json_typeof(operations) = 'array'),
  document json not null check (json_typeof(document) = 'object'),
  renderer text not null,
  domain_version text not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (id, feature, design),
  foreign key (feature, design, base_revision)
    references aura_workspace.revision(feature, design, revision)
);

-- The adopted design and an optional later Undo each point to the
-- actual before and after saves, even after a fresh comparison.
create table aura_workspace.proposal_decision (
  proposal uuid not null,
  feature text not null,
  design text not null,
  kind text not null check (kind in ('adopt', 'decline', 'undo')),
  request_id uuid primary key,
  request_digest text not null,
  author text not null,
  previous_revision uuid not null,
  revision uuid unique,
  created_at timestamptz not null default clock_timestamp(),
  check ((kind = 'decline') = (revision is null)),
  foreign key (proposal, feature, design)
    references aura_workspace.proposal(id, feature, design),
  foreign key (feature, design, previous_revision)
    references aura_workspace.revision(feature, design, revision),
  foreign key (feature, design, revision)
    references aura_workspace.revision(feature, design, revision),
  unique (proposal, kind)
);
create unique index one_proposal_decision on aura_workspace.proposal_decision (proposal)
  where kind in ('adopt', 'decline');
