-- Pantry List: run once in the Supabase SQL editor.
create table public.lists (
  id text primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
create table public.members (
  list_id text references public.lists on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (list_id, user_id)
);
create table public.items (
  id text primary key,
  list_id text not null references public.lists on delete cascade,
  name text not null,
  qty text not null default '',
  aisle text not null default 'Other',
  checked boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.recipes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create function public.is_member(target text) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where list_id = target and user_id = auth.uid()) $$;

create function public.add_owner() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin insert into public.members values (new.id, new.owner); return new; end $$;
create trigger lists_add_owner after insert on public.lists for each row execute function public.add_owner();

create function public.join_list(code text) returns text
language plpgsql security definer set search_path = '' as
$$
declare target text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into target from public.lists where invite_code = code;
  if target is null then raise exception 'That invite is not valid'; end if;
  insert into public.members values (target, auth.uid()) on conflict do nothing;
  return target;
end $$;

-- The owner deletes a list; anyone else just leaves it.
create function public.remove_list(target text) returns void
language plpgsql security definer set search_path = '' as
$$
begin
  delete from public.lists where id = target and owner = auth.uid();
  delete from public.members where list_id = target and user_id = auth.uid();
end $$;

alter table public.lists enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;
alter table public.recipes enable row level security;

create policy lists_read on public.lists for select using (owner = auth.uid() or public.is_member(id));
create policy lists_add on public.lists for insert with check (owner = auth.uid());
create policy lists_rename on public.lists for update using (public.is_member(id)) with check (public.is_member(id));
create policy members_read on public.members for select using (user_id = auth.uid());
create policy items_all on public.items for all using (public.is_member(list_id)) with check (public.is_member(list_id));
create policy recipes_all on public.recipes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.lists, public.members, public.items, public.recipes from anon, authenticated;
grant select, insert on public.lists to authenticated;
grant update (name) on public.lists to authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.items, public.recipes to authenticated;
revoke execute on function public.join_list(text), public.remove_list(text) from public, anon;
grant execute on function public.join_list(text), public.remove_list(text), public.is_member(text) to authenticated;

alter publication supabase_realtime add table public.lists, public.items;
