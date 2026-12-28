-- Counts what each family, each visitor and the whole site used on one day, so that the site can be open to everyone.
-- A visitor is a keyed hash of their network address that changes every day. Rows are deleted after a week.
-- families.uses_left, the limit of the old trials, is no longer read.
create table usage (
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  what text not null,
  count int not null,
  primary key (day, what)
);
