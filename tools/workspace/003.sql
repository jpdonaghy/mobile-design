-- Keep the brief a checkpoint was saved against, independent of later edits.
-- The same content within a feature shares one immutable snapshot.
create table aura_workspace.brief_revision (
  feature text not null references aura_workspace.feature(id),
  revision text not null,
  name text not null,
  purpose text not null,
  brief text not null,
  primary key (feature, revision)
);

-- Earlier saves have no recorded renderer or brief version. Leave them unknown.
alter table aura_workspace.revision
  add column checkpoint text check (length(trim(checkpoint)) between 1 and 80),
  add column brief_revision text,
  add column renderer text,
  add column restored_from uuid,
  add foreign key (feature, brief_revision) references aura_workspace.brief_revision(feature, revision),
  add unique (feature, design, revision),
  add foreign key (feature, design, restored_from) references aura_workspace.revision(feature, design, revision);
