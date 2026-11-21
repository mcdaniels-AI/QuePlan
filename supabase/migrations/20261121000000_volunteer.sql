-- QuePlan — volunteering missions and $bombones rewards
alter table public.items
  add column if not exists is_volunteer boolean not null default false,
  add column if not exists bombones_reward integer check (bombones_reward is null or bombones_reward >= 0);

create index if not exists items_volunteer_idx on public.items (is_volunteer) where is_volunteer = true;
