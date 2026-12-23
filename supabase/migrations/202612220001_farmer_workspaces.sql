-- Private account workspace snapshots for the current farmer application.
-- All access is restricted to the authenticated owner.
create table if not exists public.farmer_workspaces (
    user_id uuid primary key references auth.users(id) on delete cascade,
    workspace jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now(),
    constraint workspace_is_object check (jsonb_typeof(workspace) = 'object')
);
alter table public.farmer_workspaces enable row level security;
revoke all on public.farmer_workspaces from anon;
grant select, insert, update, delete on public.farmer_workspaces to authenticated;
create policy "Read own workspace" on public.farmer_workspaces for select to authenticated
    using ((select auth.uid()) = user_id);
create policy "Create own workspace" on public.farmer_workspaces for insert to authenticated
    with check ((select auth.uid()) = user_id);
create policy "Update own workspace" on public.farmer_workspaces for update to authenticated
    using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own workspace" on public.farmer_workspaces for delete to authenticated
    using ((select auth.uid()) = user_id);
