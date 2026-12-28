-- One workspace per database. Its identity survives restarts and differs
-- across fresh databases, even if they contain designs with the same names.
create table aura_workspace.workspace (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null unique default true check (singleton)
);
insert into aura_workspace.workspace default values;

-- Seed once during migration. Removing access must survive reconnections.
-- Keep attribution on prior revisions independent of current membership.
create table aura_workspace.membership (
  workspace_id uuid not null references aura_workspace.workspace(id),
  identity text primary key check (btrim(identity) <> ''),
  member_role text not null check (member_role in ('author', 'reviewer'))
);
insert into aura_workspace.membership (workspace_id, identity, member_role)
  select id, identity, member_role from aura_workspace.workspace
  cross join (values ('local', 'author'), ('reviewer', 'reviewer')) as seed(identity, member_role);
