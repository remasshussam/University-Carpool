create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now(),

  constraint different_message_users check (sender_id <> receiver_id)
);

create index if not exists messages_ride_id_idx
  on public.messages (ride_id, created_at);

alter table public.messages enable row level security;

drop policy if exists "Users can read their own messages" on public.messages;

create policy "Users can read their own messages"
on public.messages
for select
to authenticated
using (
  sender_id = (select auth.uid())
  or receiver_id = (select auth.uid())
);

drop policy if exists "Users can send messages as themselves" on public.messages;

create policy "Users can send messages as themselves"
on public.messages
for insert
to authenticated
with check (sender_id = (select auth.uid()));

notify pgrst, 'reload schema';
