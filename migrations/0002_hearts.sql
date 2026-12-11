create table if not exists hearts (
  id integer primary key,
  total integer not null default 0
);

insert into hearts (id, total)
values (1, 0)
on conflict (id) do nothing;
