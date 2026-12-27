-- Dedicated free-play Golden Dragon project. Applied on Dec 26, 2026.
begin;
create schema if not exists gd_private;
revoke all on schema gd_private from public,anon,authenticated;
grant usage on schema gd_private to authenticated;
create table public.gd_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 24),
 favorites text[] not null default '{}' check (cardinality(favorites)<=3 and favorites <@ array['0','1','2']::text[])
);
create table public.gd_presence (
 user_id uuid primary key references auth.users(id) on delete cascade,
 room_id smallint not null check(room_id between 0 and 2),
 seat_index smallint not null check(seat_index between 0 and 3),
 seen_at timestamptz not null default now(),
 unique(room_id,seat_index)
);
alter table public.gd_profiles enable row level security;
alter table public.gd_presence enable row level security;
revoke all on public.gd_profiles,public.gd_presence from public,anon,authenticated;
grant select,insert,update on public.gd_profiles to authenticated;
grant select,delete on public.gd_presence to authenticated;
create policy gd_own_profile_read on public.gd_profiles for select to authenticated using ((select auth.uid())=user_id);
create policy gd_own_profile_create on public.gd_profiles for insert to authenticated with check ((select auth.uid())=user_id);
create policy gd_own_profile_update on public.gd_profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy gd_own_presence_read on public.gd_presence for select to authenticated using ((select auth.uid())=user_id);
create policy gd_own_presence_delete on public.gd_presence for delete to authenticated using ((select auth.uid())=user_id);
create function gd_private.claim_seat(p_room integer) returns integer language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_seat integer;
begin
 if v_uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_room is null or p_room not between 0 and 2 then raise exception 'Invalid room' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(814021::bigint);
 delete from public.gd_presence where seen_at<=pg_catalog.now()-interval '90 seconds';
 select seat_index into v_seat from public.gd_presence where user_id=v_uid and room_id=p_room;
 if found then update public.gd_presence set seen_at=pg_catalog.now() where user_id=v_uid; return v_seat; end if;
 select s.i into v_seat from pg_catalog.generate_series(0,3) s(i) where not exists (select 1 from public.gd_presence p where p.room_id=p_room and p.seat_index=s.i) order by s.i limit 1;
 if not found then raise exception 'Room is full' using errcode='P0001'; end if;
 delete from public.gd_presence where user_id=v_uid;
 insert into public.gd_presence(user_id,room_id,seat_index,seen_at) values(v_uid,p_room,v_seat,pg_catalog.now());
 return v_seat;
end;$$;
revoke all on function gd_private.claim_seat(integer) from public,anon,authenticated;
grant execute on function gd_private.claim_seat(integer) to authenticated;
create function public.gd_join_room(p_room integer) returns integer language sql security invoker set search_path='' as $$select gd_private.claim_seat(p_room);$$;
revoke all on function public.gd_join_room(integer) from public,anon,authenticated;
grant execute on function public.gd_join_room(integer) to authenticated;
create function gd_private.room_counts() returns table(room_id integer,online_count integer) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return query select r.i, count(p.user_id)::integer from pg_catalog.generate_series(0,2) r(i)
 left join public.gd_presence p on p.room_id=r.i and p.seen_at>pg_catalog.now()-interval '90 seconds' group by r.i;
end;$$;
revoke all on function gd_private.room_counts() from public,anon,authenticated;
grant execute on function gd_private.room_counts() to authenticated;
create view public.gd_room_counts with (security_invoker=true,security_barrier=true) as select * from gd_private.room_counts();
revoke all on public.gd_room_counts from public,anon,authenticated;
grant select on public.gd_room_counts to authenticated;
commit;
