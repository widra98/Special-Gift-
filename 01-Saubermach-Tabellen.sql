begin;
create table if not exists richard_private.cleaning_tasks (
  id uuid primary key,
  creator uuid not null references richard_private.members(user_id),
  assignee uuid not null references richard_private.members(user_id),
  title text not null check(char_length(btrim(title)) between 1 and 160),
  description text not null default '' check(char_length(description)<=1000),
  points integer not null check(points>0),
  status text not null default 'open' check(status in ('open','submitted','approved','cancelled')),
  created_at timestamptz not null default now(),
  check(creator<>assignee)
);
alter table richard_private.cleaning_tasks enable row level security;
revoke all on table richard_private.cleaning_tasks from public,anon,authenticated;

create or replace function richard_private.cleaning_unlocked() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from richard_private.members where user_id=auth.uid())
    and exists(select 1 from richard_private.advent26 where day=3 and solved and opened_at is not null);
$$;
revoke all on function richard_private.cleaning_unlocked() from public,anon,authenticated;
grant execute on function richard_private.cleaning_unlocked() to authenticated;

create or replace function richard_private.balance(p_user uuid) returns bigint
language sql stable security definer set search_path='' as $$
  select coalesce((select sum(case when points=50 then 1 else points end) from richard_private.attempts where user_id=p_user),0)
    + (select count(*) from richard_private.match_answers a join richard_private.match_answers b
        on a.question_id=b.question_id and a.user_id<>b.user_id and a.selected_index=b.selected_index where a.user_id=p_user)
    + coalesce((select sum(points) from richard_private.cleaning_tasks where assignee=p_user and status='approved'),0)
    - coalesce((select sum(debit_points) from richard_private.redemptions where user_id=p_user),0);
$$;
commit;
