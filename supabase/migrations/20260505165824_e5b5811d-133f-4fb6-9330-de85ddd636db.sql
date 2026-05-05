
-- Fix search path on touch_updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- Revoke execute on internal trigger functions (only triggers need them, run as definer)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_project() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- Helper functions are used inside RLS policies; authenticated needs execute, but revoke from anon
revoke execute on function public.is_project_member(uuid, uuid) from public, anon;
revoke execute on function public.has_project_role(uuid, uuid, public.app_role) from public, anon;
