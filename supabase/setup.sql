-- Run once in Supabase SQL Editor. Safe to rerun (does not reset the event).
begin;
create table if not exists public.besa_game (
  id integer primary key check (id = 1), data jsonb not null
);
create table if not exists public.besa_participants (
  generation integer not null, id integer not null, token uuid not null,
  primary key (generation,id), unique(generation,token)
);
create table if not exists public.besa_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.besa_game enable row level security;
alter table public.besa_participants enable row level security;
alter table public.besa_admins enable row level security;
revoke all on public.besa_game, public.besa_participants, public.besa_admins from anon, authenticated;

create or replace function public.besa_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.besa_admins where user_id = auth.uid());
$$;
revoke all on function public.besa_is_admin() from public, anon, authenticated;
grant execute on function public.besa_is_admin() to authenticated;

create or replace function public.besa_initial(generation integer default 1) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'generation',generation,'open',true,'phase','draw','selected',null,'started',0,
    'drawPool','[]'::jsonb,'giftPool','[]'::jsonb,'giftWinner',null,'history','[]'::jsonb,
    'gifts',(select jsonb_agg(jsonb_build_object('id',i,'title','Dhurata '||i,'image','','awardedTo',null) order by i) from generate_series(1,6) i),
    'songs','[]'::jsonb)
$$;
revoke all on function public.besa_initial(integer) from public, anon, authenticated;
insert into public.besa_game(id,data) values (1,public.besa_initial(1)) on conflict(id) do nothing;

-- No direct writes to the event from the browser. All actions go through this
-- transaction; the row lock serializes joins and game changes, even across devices.
create or replace function public.besa_command(command text, payload jsonb default '{}'::jsonb, player_token uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s jsonb; g integer; is_admin boolean := public.besa_is_admin();
  all_ids jsonb; available jsonb; pid integer; n integer; idx integer;
  gift_idx integer; selected integer; giftid integer; winner jsonb;
  history jsonb; gifts jsonb; songs jsonb; elapsed bigint; now_ms bigint;
  removed text := ''; media_key text; title text; kind text; correct boolean;
  song_pool jsonb; song_key text; song_count integer;
begin
  if command = 'state' then
    select data into s from public.besa_game where id=1;
  else
    if command <> 'join' and not is_admin then raise exception 'Ky veprim kërkon administrator.' using errcode='42501'; end if;
    select data into s from public.besa_game where id=1 for update;
  end if;
  if s is null then raise exception 'Databaza nuk është inicializuar.'; end if;
  g := (s->>'generation')::integer;
  select coalesce(jsonb_agg(p.id order by p.id),'[]'::jsonb) into all_ids
    from public.besa_participants p where p.generation=g;
  select coalesce(jsonb_agg(a.id order by a.id),'[]'::jsonb) into available
    from jsonb_array_elements_text(all_ids) a_id
    cross join lateral (select a_id::integer as id) a
    where not exists(select 1 from jsonb_array_elements(s->'history') h where (h->>'id')::integer=a.id);
  if player_token is not null then
    select p.id into pid from public.besa_participants p where p.generation=g and p.token=player_token;
  end if;
  -- The candidate pool excludes ONLY tracks correctly guessed this game.
  -- Incorrect answers remain eligible, including immediately in the next round.
  history:=s->'history'; songs:=s->'songs';
  select coalesce(jsonb_agg(t->>'key'),'[]'::jsonb) into song_pool
    from jsonb_array_elements(songs) t
    where t->>'key' is not null and not exists (
      select 1 from jsonb_array_elements(history) h
      where h->>'songKey'=t->>'key' and h->'correct'='true'::jsonb
    );
  song_count:=jsonb_array_length(song_pool);
  if command='state' then
    if is_admin and s->>'phase'='song' then
      select h->>'songKey' into song_key from jsonb_array_elements(history) h
        where (h->>'id')::integer=(s->>'selected')::integer;
    end if;
    if not is_admin then
      select coalesce(jsonb_agg(h-'songKey' order by ord),'[]'::jsonb) into history
      from jsonb_array_elements(history) with ordinality x(h,ord);
      s:=s||jsonb_build_object('songs','[]'::jsonb,'history',history);
    end if;
    return s||jsonb_build_object('total',jsonb_array_length(all_ids),'available',available,'playerId',pid,'admin',is_admin,'currentSong',song_key,'songsRemaining',case when is_admin then song_count else 0 end);
  end if;
  if command='join' then
    if player_token is null then raise exception 'Token i pavlefshëm.'; end if;
    if pid is not null then return jsonb_build_object('id',pid); end if;
    if not (s->>'open')::boolean then raise exception 'Regjistrimi është mbyllur.'; end if;
    select coalesce(max(p.id),0)+1 into pid from public.besa_participants p where p.generation=g;
    insert into public.besa_participants(generation,id,token) values(g,pid,player_token);
    return jsonb_build_object('id',pid);
  end if;

  now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
  elapsed:=now_ms-(s->>'started')::bigint;
  selected:=(s->>'selected')::integer;
  history:=s->'history'; gifts:=s->'gifts'; songs:=s->'songs';
  select ord::integer-1 into idx from jsonb_array_elements(history) with ordinality h(v,ord) where (v->>'id')::integer=selected;
  case command
  when 'registration' then
    s:=jsonb_set(s,'{open}',to_jsonb(coalesce((payload->>'open')::boolean,false)));
  when 'spin' then
    if s->>'phase'<>'draw' then raise exception 'Përfundo raundin aktual.'; end if;
    if not exists(select 1 from jsonb_array_elements(gifts) x where x->>'awardedTo' is null) then raise exception 'Të gjitha dhuratat janë fituar.'; end if;
    n:=jsonb_array_length(available);
    if n=0 then raise exception 'Nuk ka pjesëmarrës në short.'; end if;
    if song_count=0 then raise exception 'Nuk ka këngë të mbetura. Ngarko muzikë MP3 në panelin e administratorit.'; end if;
    selected:=(available->>floor(random()*n)::integer)::integer;
    song_key:=song_pool->>floor(random()*song_count)::integer;
    history:=history||jsonb_build_array(jsonb_build_object('id',selected,'correct',null,'giftId',null,'songKey',song_key));
    s:=s||jsonb_build_object('drawPool',available,'selected',selected,'history',history,'phase','song','started',now_ms,'giftPool','[]'::jsonb,'giftWinner',null);
  when 'prepare-song' then
    -- Supports an unfinished round from the previous version.
    if s->>'phase'<>'song' or idx is null then raise exception 'Nuk ka raund aktiv.'; end if;
    if history->idx->>'songKey' is not null then return jsonb_build_object('ok',true); end if;
    if song_count=0 then raise exception 'Ngarko muzikë MP3 fillimisht.'; end if;
    song_key:=song_pool->>floor(random()*song_count)::integer;
    s:=jsonb_set(s,'{history}',jsonb_set(history,array[idx::text,'songKey'],to_jsonb(song_key),true));
  when 'answer' then
    if s->>'phase'<>'song' or idx is null or elapsed<7800 then raise exception 'Prit përfundimin e shortit.'; end if;
    if jsonb_typeof(payload->'correct') is distinct from 'boolean' then raise exception 'Përgjigje e pavlefshme.'; end if;
    correct:=(payload->>'correct')::boolean;
    history:=jsonb_set(history,array[idx::text,'correct'],to_jsonb(correct));
    s:=s||jsonb_build_object('history',history,'phase',case when correct then 'gift' else 'miss' end,'started',0);
  when 'gift-spin' then
    if s->>'phase'<>'gift' or idx is null then raise exception 'Konfirmo përgjigjen e saktë fillimisht.'; end if;
    select coalesce(jsonb_agg((x->>'id')::integer order by (x->>'id')::integer),'[]'::jsonb) into available from jsonb_array_elements(gifts) x where x->>'awardedTo' is null;
    n:=jsonb_array_length(available);
    if n=0 then raise exception 'Nuk ka më dhurata.'; end if;
    giftid:=(available->>floor(random()*n)::integer)::integer;
    select ord::integer-1 into gift_idx from jsonb_array_elements(gifts) with ordinality x(v,ord) where (v->>'id')::integer=giftid;
    gifts:=jsonb_set(gifts,array[gift_idx::text,'awardedTo'],to_jsonb(selected));
    history:=jsonb_set(history,array[idx::text,'giftId'],to_jsonb(giftid));
    s:=s||jsonb_build_object('giftPool',available,'giftWinner',giftid,'gifts',gifts,'history',history,'phase','won','started',now_ms);
  when 'next' then
    if s->>'phase' not in ('won','miss') or (s->>'phase'='won' and elapsed<7800) then raise exception 'Përfundo raundin aktual.'; end if;
    s:=s||jsonb_build_object('phase','draw','selected',null,'started',0,'giftWinner',null,'drawPool','[]'::jsonb,'giftPool','[]'::jsonb);
  when 'gift-add' then
    -- Preserve all configured and awarded gifts; the new ID is unique under
    -- the existing game row lock. New gifts enter the next eligible pool.
    select greatest(coalesce(max((x->>'id')::integer),0),coalesce((s->>'giftSeq')::integer,0))+1 into giftid
      from jsonb_array_elements(gifts) x;
    title:=left(trim(coalesce(payload->>'title','')),80);
    if title='' then title:='Dhurata '||giftid; end if;
    gifts:=gifts||jsonb_build_array(jsonb_build_object('id',giftid,'title',title,'image','','awardedTo',null));
    s:=s||jsonb_build_object('gifts',gifts,'giftSeq',giftid);
  when 'gift-delete' then
    if payload->>'confirm' is distinct from 'DELETE' then raise exception 'Konfirmimi i fshirjes mungon.'; end if;
    giftid:=(payload->>'id')::integer;
    select ord::integer-1 into gift_idx from jsonb_array_elements(gifts) with ordinality x(v,ord)
      where (v->>'id')::integer=giftid;
    if gift_idx is null then raise exception 'Dhurata nuk ekziston.'; end if;
    if gifts->gift_idx->>'awardedTo' is not null
       or exists(select 1 from jsonb_array_elements(history) h where (h->>'giftId')::integer=giftid)
    then raise exception 'Dhurata është fituar dhe nuk mund të fshihet.'; end if;
    if s->>'phase'='won' and elapsed<7800 then raise exception 'Prit përfundimin e SPIN-it të dhuratave.'; end if;
    if s->>'phase' in ('song','gift') and (select count(*) from jsonb_array_elements(gifts) x where x->>'awardedTo' is null)<=1
      then raise exception 'Duhet të mbetet një dhuratë për raundin aktual.'; end if;
    -- Keep the highest allocated ID even when the last-added gift is deleted.
    select greatest(coalesce(max((x->>'id')::integer),0),coalesce((s->>'giftSeq')::integer,0)) into n
      from jsonb_array_elements(gifts) x;
    removed:=gifts->gift_idx->>'image';
    gifts:=gifts-gift_idx;
    s:=s||jsonb_build_object('gifts',gifts,'giftSeq',n);
  when 'gift-title' then
    title:=left(trim(coalesce(payload->>'title','')),80);
    select ord::integer-1 into gift_idx from jsonb_array_elements(gifts) with ordinality x(v,ord) where (v->>'id')::integer=(payload->>'id')::integer and v->>'awardedTo' is null;
    if gift_idx is null or title='' then raise exception 'Emër jo i vlefshëm.'; end if;
    s:=jsonb_set(s,'{gifts}',jsonb_set(gifts,array[gift_idx::text,'title'],to_jsonb(title)));
  when 'upload' then
    kind:=payload->>'kind'; media_key:=payload->>'key';
    if kind not in ('song','gift') or media_key is null or media_key !~ ('^'||kind||'-[0-9a-f-]{36}$') then raise exception 'Skedar i pavlefshëm.'; end if;
    if not exists(select 1 from storage.objects o where o.bucket_id=case when kind='song' then 'besa-songs' else 'besa-gifts' end and o.name=media_key) then raise exception 'Skedari nuk u ngarkua.'; end if;
    if kind='song' then
      if exists(select 1 from jsonb_array_elements(songs) x where x->>'id'=media_key) then return jsonb_build_object('ok',true); end if;
      songs:=songs||jsonb_build_array(jsonb_build_object('id',media_key,'title',left(coalesce(nullif(trim(payload->>'title'),''),'Kënga'),150),'key',media_key));
      s:=jsonb_set(s,'{songs}',songs);
    else
      select ord::integer-1 into gift_idx from jsonb_array_elements(gifts) with ordinality x(v,ord) where (v->>'id')::integer=(payload->>'giftId')::integer and v->>'awardedTo' is null;
      if gift_idx is null then raise exception 'Dhurata nuk mund të ndryshohet.'; end if;
      removed:=gifts->gift_idx->>'image';
      s:=jsonb_set(s,'{gifts}',jsonb_set(gifts,array[gift_idx::text,'image'],to_jsonb(media_key)));
    end if;
  when 'song-delete' then
    if s->>'phase'='song' and idx is not null and history->idx->>'songKey'=payload->>'id' then
      raise exception 'Nuk mund të heqësh këngën e raundit aktiv.';
    end if;
    select x->>'key' into removed from jsonb_array_elements(songs) x where x->>'id'=payload->>'id';
    select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) into songs from jsonb_array_elements(songs) with ordinality t(x,ord) where x->>'id' is distinct from payload->>'id';
    s:=jsonb_set(s,'{songs}',songs);
  when 'reset' then
    if payload->>'confirm' is distinct from 'RESET' then raise exception 'Konfirmimi mungon.'; end if;
    if not coalesce((payload->>'keepParticipants')::boolean,false) then
      g:=g+1;
    end if;
    select coalesce(jsonb_agg(jsonb_set(x,'{awardedTo}','null'::jsonb) order by ord),'[]'::jsonb) into gifts from jsonb_array_elements(gifts) with ordinality t(x,ord);
    s:=public.besa_initial(g)||jsonb_build_object('gifts',gifts,'songs',songs,'giftSeq',coalesce((s->>'giftSeq')::integer,0));
  else
    raise exception 'Veprim i panjohur.';
  end case;
  update public.besa_game set data=s where id=1;
  return jsonb_build_object('ok',true,'removed',coalesce(removed,''));
end;
$$;
revoke all on function public.besa_command(text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.besa_command(text,jsonb,uuid) to anon, authenticated;

-- Public gift photos; private MP3 files (only authenticated, allow-listed admin).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('besa-gifts','besa-gifts',true,5242880,array['image/png','image/jpeg','image/webp']),
       ('besa-songs','besa-songs',false,20971520,array['audio/mpeg'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "besa media admin select" on storage.objects;
drop policy if exists "besa media admin insert" on storage.objects;
drop policy if exists "besa media admin delete" on storage.objects;
create policy "besa media admin select" on storage.objects for select to authenticated using (bucket_id in ('besa-gifts','besa-songs') and public.besa_is_admin());
create policy "besa media admin insert" on storage.objects for insert to authenticated with check (bucket_id in ('besa-gifts','besa-songs') and public.besa_is_admin());
create policy "besa media admin delete" on storage.objects for delete to authenticated using (bucket_id in ('besa-gifts','besa-songs') and public.besa_is_admin());
commit;

-- After creating an admin in Authentication > Users, run this separately,
-- replacing the email with your real admin email:
-- insert into public.besa_admins(user_id)
-- select id from auth.users where email='YOUR_ADMIN_EMAIL' on conflict do nothing;
