do $install$
declare
  migration constant text := '2026-12-advent-tuerchen-3';
  riddle constant text := 'Viele Paare wohnen bei mir, doch keines braucht ein Bett. Finde mich. Was findest du in mir?';
  target richard_private.advent26%rowtype;
  occupied richard_private.advent26%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('fuer-uns-advent-2026'));
  if exists(select 1 from richard_private.app_migrations where id=migration) then
    update richard_private.advent26 set puzzle=riddle,rev=rev+1
      where slot=12 and day=3 and puzzle is distinct from riddle;
    return;
  end if;
  perform slot from richard_private.advent26 order by slot for update;
  select * into strict target from richard_private.advent26 where slot=12;
  select * into occupied from richard_private.advent26 where day=3;
  if target.opened_at is not null and target.day is distinct from 3 then
    raise exception 'Das Putzmotiv wurde bereits geöffnet.';
  end if;
  if occupied.slot is not null and occupied.slot<>target.slot then
    if occupied.opened_at is not null then raise exception 'Türchen 3 wurde bereits geöffnet.'; end if;
    if occupied.ready and target.day is null then
      raise exception 'Für Türchen 3 ist bereits eine andere Überraschung eingeplant.';
    end if;
    update richard_private.advent26 set day=target.day,rev=rev+1 where slot=occupied.slot;
  end if;
  update richard_private.advent26 set day=3,ready=true,rev=rev+1,
    kind='Aufgabe',title='Saubermach Challenge',
    puzzle=riddle,
    answer='Schwamm',
    body='Zeit für unsere Saubermach Challenge! Ab heute können wir uns gegenseitig kleine und große Aufgaben im Haushalt stellen. Wer die Aufgabe erstellt, legt fest, wie viele Punkte sie wert ist. Nach der Erledigung und Bestätigung landen die Punkte im Prämien-Shop.',
    bonus='',solved=opened_at is not null
    where slot=target.slot;
  insert into richard_private.app_migrations(id) values(migration);
  notify pgrst,'reload schema';
end;
$install$;
