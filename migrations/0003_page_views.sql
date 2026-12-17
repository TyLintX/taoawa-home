create table if not exists page_view_total (
  id integer primary key check (id = 1),
  total bigint not null default 0
);

insert into page_view_total (id, total)
values (1, 0)
on conflict (id) do nothing;

create table if not exists page_view_daily (
  view_date date primary key,
  views bigint not null default 0
);
