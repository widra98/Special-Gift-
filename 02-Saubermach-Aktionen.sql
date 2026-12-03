begin;
create or replace function public.rq_cleaning(p_action text default 'list',
  p_id uuid default null, p_title text default null,
  p_description text default '', p_points int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := richard_private.require_member();
  other_user uuid;
  task richard_private.cleaning_tasks%rowtype;
begin
  if not richard_private.cleaning_unlocked() then
    raise exception 'Die Saubermach Challenge wartet hinter Türchen 3.' using errcode='42501';
  end if;
  if p_action='create' then
    select user_id into strict other_user from richard_private.members where user_id<>u;
    if p_id is null or nullif(btrim(p_title),'') is null or char_length(btrim(p_title))>160
      or p_points is null or p_points<1 or char_length(coalesce(p_description,''))>1000 then
      raise exception 'Bitte gib eine Aufgabe und positive ganze Punkte an.';
    end if;
    insert into richard_private.cleaning_tasks(id,creator,assignee,title,description,points)
    values(p_id,u,other_user,btrim(p_title),btrim(coalesce(p_description,'')),p_points)
    on conflict(id) do nothing;
    select * into task from richard_private.cleaning_tasks where id=p_id;
    if task.creator<>u or task.title<>btrim(p_title) or task.points<>p_points
      or task.description<>btrim(coalesce(p_description,'')) then
      raise exception 'Diese Aufgaben-ID wurde bereits verwendet.';
    end if;
  elsif p_action in ('done','approve','reopen','cancel') then
    select * into task from richard_private.cleaning_tasks where id=p_id for update;
    if not found then raise exception 'Aufgabe nicht gefunden.'; end if;
    if p_action='done' and task.assignee=u then
      if task.status='open' then update richard_private.cleaning_tasks set status='submitted' where id=p_id; end if;
    elsif p_action='approve' and task.creator=u then
      if task.status='submitted' then update richard_private.cleaning_tasks set status='approved' where id=p_id; end if;
    elsif p_action='reopen' and task.creator=u then
      if task.status='submitted' then update richard_private.cleaning_tasks set status='open' where id=p_id; end if;
    elsif p_action='cancel' and task.creator=u then
      if task.status='open' then update richard_private.cleaning_tasks set status='cancelled' where id=p_id; end if;
    else
      raise exception 'Diese Aktion darf nur die zuständige Person ausführen.' using errcode='42501';
    end if;
  elsif p_action is distinct from 'list' then
    raise exception 'Unbekannte Aktion.';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.id,'title',t.title,'description',t.description,'points',t.points,
    'status',t.status,'mine',t.creator=u,'assignee',m.display_name
  ) order by t.created_at desc), '[]'::jsonb)
  from richard_private.cleaning_tasks t join richard_private.members m on m.user_id=t.assignee
  where t.status<>'cancelled' and u in (t.creator,t.assignee));
end;
$$;
revoke all on function public.rq_cleaning(text,uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.rq_cleaning(text,uuid,text,text,int) to authenticated;

create or replace function public.rq_snapshot() returns jsonb
language sql security invoker set search_path='' as $$
  select richard_private.snapshot_with_tips()
    || jsonb_build_object('wish_movies_unlocked',richard_private.wish_movies_unlocked(),
      'delivery_reviews_unlocked',richard_private.delivery_reviews_unlocked(),
      'cleaning_unlocked',richard_private.cleaning_unlocked());
$$;
notify pgrst,'reload schema';
commit;
