
-- Roles enum
create type public.app_role as enum ('admin', 'member');
create type public.task_status as enum ('todo', 'in_progress', 'done');
create type public.task_priority as enum ('low', 'medium', 'high');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.projects enable row level security;

-- Project members
create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'member',
  created_at timestamptz not null default now(),
  unique(project_id, user_id)
);
alter table public.project_members enable row level security;

-- Tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  assignee_id uuid references auth.users(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks enable row level security;

-- Helper: is project member
create or replace function public.is_project_member(_project_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.project_members where project_id = _project_id and user_id = _user_id);
$$;

-- Helper: has project role
create or replace function public.has_project_role(_project_id uuid, _user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.project_members where project_id = _project_id and user_id = _user_id and role = _role);
$$;

-- Profiles policies
create policy "Profiles viewable by authenticated"
  on public.profiles for select to authenticated using (true);
create policy "Users update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);
create policy "Users insert own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);

-- Projects policies
create policy "Members can view projects"
  on public.projects for select to authenticated
  using (public.is_project_member(id, auth.uid()));
create policy "Authenticated can create projects"
  on public.projects for insert to authenticated with check (auth.uid() = owner_id);
create policy "Admins can update projects"
  on public.projects for update to authenticated
  using (public.has_project_role(id, auth.uid(), 'admin'));
create policy "Admins can delete projects"
  on public.projects for delete to authenticated
  using (public.has_project_role(id, auth.uid(), 'admin'));

-- Project members policies
create policy "Members can view membership"
  on public.project_members for select to authenticated
  using (public.is_project_member(project_id, auth.uid()));
create policy "Admins can add members"
  on public.project_members for insert to authenticated
  with check (public.has_project_role(project_id, auth.uid(), 'admin'));
create policy "Admins can update members"
  on public.project_members for update to authenticated
  using (public.has_project_role(project_id, auth.uid(), 'admin'));
create policy "Admins can remove members"
  on public.project_members for delete to authenticated
  using (public.has_project_role(project_id, auth.uid(), 'admin'));

-- Tasks policies
create policy "Members can view tasks"
  on public.tasks for select to authenticated
  using (public.is_project_member(project_id, auth.uid()));
create policy "Members can create tasks"
  on public.tasks for insert to authenticated
  with check (public.is_project_member(project_id, auth.uid()) and auth.uid() = created_by);
create policy "Admins or assignee can update tasks"
  on public.tasks for update to authenticated
  using (
    public.has_project_role(project_id, auth.uid(), 'admin')
    or assignee_id = auth.uid()
  );
create policy "Admins can delete tasks"
  on public.tasks for delete to authenticated
  using (public.has_project_role(project_id, auth.uid(), 'admin'));

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Auto profile + auto admin membership for project owner
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_new_project()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'admin');
  return new;
end; $$;

create trigger on_project_created
  after insert on public.projects
  for each row execute function public.handle_new_project();
