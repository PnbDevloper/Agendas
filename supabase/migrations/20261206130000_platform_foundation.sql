create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;
begin;

create type public.platform_role as enum ('user', 'super_admin');
create type public.shop_role as enum ('owner', 'staff', 'barber');
create type public.shop_status as enum ('pending', 'active', 'suspended');
create type public.appointment_status as enum ('pending', 'confirmed', 'cancelled', 'completed', 'no_show');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'cancelled', 'expired');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  platform_role public.platform_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barbershops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(trim(name)) between 2 and 120),
  logo_path text,
  description text,
  address text,
  city text,
  state text,
  phone text,
  whatsapp text,
  instagram text,
  contact_email text,
  timezone text not null default 'America/Sao_Paulo',
  status public.shop_status not null default 'pending',
  is_published boolean not null default false,
  cancellation_policy text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_memberships (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.shop_role not null,
  permissions jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

create table public.shop_invites (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  email text not null,
  role public.shop_role not null check (role in ('staff', 'barber')),
  permissions jsonb not null default '{}'::jsonb check (jsonb_typeof(permissions) = 'object'),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_by uuid not null references public.profiles (id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 100),
  description text,
  category text,
  price_cents integer not null check (price_cents >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  image_path text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id)
);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  membership_id uuid references public.shop_memberships (id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 2 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);

create table public.professional_services (
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  professional_id uuid not null,
  service_id uuid not null,
  primary key (professional_id, service_id),
  foreign key (shop_id, professional_id) references public.professionals (shop_id, id) on delete cascade,
  foreign key (shop_id, service_id) references public.services (shop_id, id) on delete cascade
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  phone text not null check (length(trim(phone)) between 8 and 32),
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, phone),
  unique (shop_id, id)
);

create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time not null,
  closes_at time not null,
  check (opens_at < closes_at),
  exclude using gist (
    shop_id with =,
    weekday with =,
    tsrange(date '2000-01-02' + opens_at, date '2000-01-02' + closes_at, '[)') with &&
  )
);

create table public.professional_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  professional_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time not null,
  closes_at time not null,
  check (opens_at < closes_at),
  foreign key (shop_id, professional_id) references public.professionals (shop_id, id) on delete cascade,
  exclude using gist (
    professional_id with =,
    weekday with =,
    tsrange(date '2000-01-02' + opens_at, date '2000-01-02' + closes_at, '[)') with &&
  )
);

create table public.professional_time_off (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  professional_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (starts_at < ends_at),
  foreign key (shop_id, professional_id) references public.professionals (shop_id, id) on delete cascade
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  client_id uuid not null,
  service_id uuid not null,
  professional_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.appointment_status not null default 'pending',
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  foreign key (shop_id, client_id) references public.clients (shop_id, id),
  foreign key (shop_id, service_id) references public.services (shop_id, id),
  foreign key (shop_id, professional_id) references public.professionals (shop_id, id),
  exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  price_cents integer not null check (price_cents >= 0),
  billing_interval text not null check (billing_interval in ('month', 'year')),
  limits jsonb not null default '{}'::jsonb,
  features jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  plan_id uuid not null references public.plans (id),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_starts_at timestamptz,
  current_period_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  provider text,
  provider_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'BRL',
  status public.payment_status not null default 'pending',
  provider text,
  provider_payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.shop_settings (
  shop_id uuid primary key references public.barbershops (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.barbershops (id) on delete cascade,
  recipient_user_id uuid references public.profiles (id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  shop_id uuid references public.barbershops (id) on delete set null,
  actor_user_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index appointments_shop_start_idx on public.appointments (shop_id, starts_at);
create index appointments_professional_start_idx on public.appointments (professional_id, starts_at);
create index clients_shop_name_idx on public.clients (shop_id, full_name);
create index payments_shop_created_idx on public.payments (shop_id, created_at desc);
create index memberships_user_active_idx on public.shop_memberships (user_id, active);
create index audit_log_shop_created_idx on public.audit_log (shop_id, created_at desc);
create unique index subscriptions_one_current_per_shop_idx
  on public.subscriptions (shop_id)
  where status in ('trialing', 'active', 'past_due');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger barbershops_set_updated_at before update on public.barbershops
for each row execute function public.set_updated_at();
create trigger services_set_updated_at before update on public.services
for each row execute function public.set_updated_at();
create trigger clients_set_updated_at before update on public.clients
for each row execute function public.set_updated_at();
create trigger appointments_set_updated_at before update on public.appointments
for each row execute function public.set_updated_at();
create trigger plans_set_updated_at before update on public.plans
for each row execute function public.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and platform_role = 'super_admin'
  );
$$;

create or replace function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shop_memberships
    where shop_id = p_shop_id and user_id = (select auth.uid()) and active
  );
$$;

create or replace function public.has_shop_permission(p_shop_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_platform_admin() or exists (
    select 1 from public.shop_memberships
    where shop_id = p_shop_id
      and user_id = (select auth.uid())
      and active
      and (role = 'owner' or coalesce(permissions -> p_permission = 'true'::jsonb, false))
  );
$$;

create or replace function public.is_assigned_professional(p_shop_id uuid, p_professional_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.professionals p
    join public.shop_memberships m on m.id = p.membership_id
    where p.shop_id = p_shop_id
      and p.id = p_professional_id
      and p.active
      and m.user_id = (select auth.uid())
      and m.role = 'barber'
      and m.active
  );
$$;

create or replace function public.guard_shop_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_platform_admin() then
    raise exception 'Somente a administração da plataforma pode alterar o status da barbearia'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger barbershops_guard_status
before update on public.barbershops
for each row execute function public.guard_shop_status();

create or replace function public.guard_membership_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.permissions is distinct from old.permissions
     and new.user_id = (select auth.uid())
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_platform_admin() then
    raise exception 'Um membro não pode alterar as próprias permissões'
      using errcode = '42501';
  end if;
  if (new.shop_id is distinct from old.shop_id or new.user_id is distinct from old.user_id)
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_platform_admin() then
    raise exception 'O estabelecimento e o usuário de uma associação não podem ser alterados'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger shop_memberships_guard_identity
before update on public.shop_memberships
for each row execute function public.guard_membership_identity();

create or replace function public.sync_professional_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    update public.professionals set active = false where membership_id = old.id;
    return old;
  end if;

  if new.active and new.role = 'barber' then
    update public.professionals set active = true where membership_id = new.id;
    if not found then
      insert into public.professionals (shop_id, membership_id, display_name)
      select new.shop_id, new.id,
        coalesce(nullif(trim(full_name), ''), nullif(split_part(email, '@', 1), ''), 'Profissional')
      from public.profiles
      where id = new.user_id;
    end if;
  else
    update public.professionals set active = false where membership_id = new.id;
  end if;
  return new;
end;
$$;

create trigger shop_memberships_sync_professional
after insert or update of role, active or delete on public.shop_memberships
for each row execute function public.sync_professional_membership();

create or replace function public.audit_shop_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_shop_id uuid;
  v_entity_id uuid;
begin
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;

  v_shop_id := nullif(v_row ->> 'shop_id', '')::uuid;
  v_entity_id := nullif(v_row ->> 'id', '')::uuid;
  if tg_table_name = 'barbershops' then
    v_shop_id := coalesce(v_shop_id, v_entity_id);
  end if;

  insert into public.audit_log (shop_id, actor_user_id, action, entity_type, entity_id)
  values (v_shop_id, auth.uid(), lower(tg_op), tg_table_name, v_entity_id);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger audit_barbershops after insert or update or delete on public.barbershops
for each row execute function public.audit_shop_change();
create trigger audit_memberships after insert or update or delete on public.shop_memberships
for each row execute function public.audit_shop_change();
create trigger audit_shop_invites after insert or update or delete on public.shop_invites
for each row execute function public.audit_shop_change();
create trigger audit_services after insert or update or delete on public.services
for each row execute function public.audit_shop_change();
create trigger audit_professionals after insert or update or delete on public.professionals
for each row execute function public.audit_shop_change();
create trigger audit_clients after insert or update or delete on public.clients
for each row execute function public.audit_shop_change();
create trigger audit_appointments after insert or update or delete on public.appointments
for each row execute function public.audit_shop_change();
create trigger audit_subscriptions after insert or update or delete on public.subscriptions
for each row execute function public.audit_shop_change();
create trigger audit_payments after insert or update or delete on public.payments
for each row execute function public.audit_shop_change();
create trigger audit_plans after insert or update or delete on public.plans
for each row execute function public.audit_shop_change();

create or replace function public.create_barbershop(
  p_name text,
  p_slug text,
  p_contact_email text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Autenticação necessária' using errcode = '28000';
  end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 120 then
    raise exception 'Nome da barbearia inválido' using errcode = '22023';
  end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then
    raise exception 'Endereço público inválido' using errcode = '22023';
  end if;

  insert into public.barbershops (name, slug, contact_email)
  values (trim(p_name), p_slug, nullif(trim(p_contact_email), ''))
  returning id into v_shop_id;

  insert into public.shop_memberships (shop_id, user_id, role)
  values (v_shop_id, v_user_id, 'owner');

  insert into public.shop_settings (shop_id) values (v_shop_id);
  return v_shop_id;
end;
$$;

create or replace function public.create_shop_invite(
  p_shop_id uuid,
  p_email text,
  p_role public.shop_role,
  p_permissions jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if not public.has_shop_permission(p_shop_id, 'members.manage') then
    raise exception 'Sem permissão para convidar membros' using errcode = '42501';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'E-mail inválido' using errcode = '22023';
  end if;
  if p_role not in ('staff', 'barber') then
    raise exception 'O convite deve ser para funcionário ou barbeiro' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_permissions, '{}'::jsonb)) <> 'object'
     or exists (
       select 1 from jsonb_each(coalesce(p_permissions, '{}'::jsonb)) permission
       where jsonb_typeof(permission.value) <> 'boolean'
     ) then
    raise exception 'As permissões devem ser valores booleanos' using errcode = '22023';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.shop_invites (shop_id, email, role, permissions, token_hash, created_by, expires_at)
  values (
    p_shop_id, v_email, p_role, coalesce(p_permissions, '{}'::jsonb),
    encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(), now() + interval '7 days'
  );
  return v_token;
end;
$$;

create or replace function public.accept_shop_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.shop_invites%rowtype;
  v_user_id uuid := auth.uid();
  v_user_email text;
begin
  if v_user_id is null then
    raise exception 'Entre na sua conta para aceitar o convite' using errcode = '28000';
  end if;
  select lower(u.email)
  into v_user_email
  from auth.users u
  where u.id = v_user_id;
  if v_user_email is null then
    raise exception 'Perfil de usuário não encontrado' using errcode = 'P0002';
  end if;

  select * into v_invite
  from public.shop_invites
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and status = 'pending'
    and expires_at > now()
    and email = v_user_email
  for update;
  if not found then
    raise exception 'Convite inválido, expirado ou destinado a outro e-mail' using errcode = 'P0002';
  end if;

  insert into public.shop_memberships (shop_id, user_id, role, permissions)
  values (v_invite.shop_id, v_user_id, v_invite.role, v_invite.permissions);
  update public.shop_invites set status = 'accepted', accepted_at = now() where id = v_invite.id;
  return v_invite.shop_id;
end;
$$;

create or replace function public.complete_professional_appointment(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
begin
  select * into v_appointment
  from public.appointments
  where id = p_appointment_id
  for update;
  if not found
     or not public.is_assigned_professional(v_appointment.shop_id, v_appointment.professional_id)
     or not public.has_shop_permission(v_appointment.shop_id, 'appointments.complete') then
    raise exception 'Sem permissão para concluir este atendimento' using errcode = '42501';
  end if;
  if v_appointment.status <> 'confirmed' or v_appointment.starts_at > now() then
    raise exception 'Somente atendimentos confirmados que já começaram podem ser concluídos' using errcode = '22023';
  end if;

  update public.appointments set status = 'completed' where id = p_appointment_id;
end;
$$;

create or replace function public.revoke_shop_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.shop_invites
  set status = 'revoked'
  where id = p_invite_id
    and status = 'pending'
    and public.has_shop_permission(shop_id, 'members.manage');
  if not found then
    raise exception 'Convite pendente não encontrado ou sem permissão' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.get_available_slots(
  p_shop_slug text,
  p_service_id uuid,
  p_date date
)
returns table (professional_id uuid, professional_name text, starts_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_shop public.barbershops%rowtype;
  v_service public.services%rowtype;
  v_weekday smallint;
begin
  select * into v_shop from public.barbershops
  where slug = p_shop_slug and status = 'active' and is_published;
  if not found then
    raise exception 'Barbearia indisponível' using errcode = 'P0002';
  end if;

  select * into v_service from public.services
  where id = p_service_id and shop_id = v_shop.id and active;
  if not found then
    raise exception 'Serviço indisponível' using errcode = 'P0002';
  end if;

  v_weekday := extract(dow from p_date)::smallint;
  return query
    select p.id, p.display_name, (slot.local_start at time zone v_shop.timezone)
    from public.professionals p
    join public.professional_services ps
      on ps.shop_id = p.shop_id and ps.professional_id = p.id and ps.service_id = v_service.id
    join public.professional_hours ph
      on ph.shop_id = p.shop_id and ph.professional_id = p.id and ph.weekday = v_weekday
    join public.business_hours bh
      on bh.shop_id = p.shop_id and bh.weekday = v_weekday
    cross join lateral generate_series(
      p_date + greatest(ph.opens_at, bh.opens_at),
      p_date + least(ph.closes_at, bh.closes_at) - make_interval(mins => v_service.duration_minutes),
      interval '15 minutes'
    ) as slot(local_start)
    where p.shop_id = v_shop.id
      and p.active
      and p_date >= (now() at time zone v_shop.timezone)::date
      and slot.local_start >= now() at time zone v_shop.timezone
      and not exists (
        select 1 from public.appointments a
        where a.professional_id = p.id
          and a.status in ('pending', 'confirmed')
          and tstzrange(a.starts_at, a.ends_at, '[)') &&
              tstzrange(
                slot.local_start at time zone v_shop.timezone,
                (slot.local_start + make_interval(mins => v_service.duration_minutes)) at time zone v_shop.timezone,
                '[)'
              )
      )
      and not exists (
        select 1 from public.professional_time_off off
        where off.professional_id = p.id
          and tstzrange(off.starts_at, off.ends_at, '[)') &&
              tstzrange(
                slot.local_start at time zone v_shop.timezone,
                (slot.local_start + make_interval(mins => v_service.duration_minutes)) at time zone v_shop.timezone,
                '[)'
              )
      )
    order by slot.local_start, p.display_name;
end;
$$;

create or replace function public.create_public_booking(
  p_shop_slug text,
  p_service_id uuid,
  p_professional_id uuid,
  p_starts_at timestamptz,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text default null,
  p_customer_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.barbershops%rowtype;
  v_service public.services%rowtype;
  v_client_id uuid;
  v_appointment_id uuid;
  v_candidate record;
  v_local_start timestamp;
  v_local_end timestamp;
  v_weekday smallint;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 160
     or length(trim(coalesce(p_customer_phone, ''))) not between 8 and 32 then
    raise exception 'Nome ou telefone inválido' using errcode = '22023';
  end if;
  if p_starts_at <= now() then
    raise exception 'O horário escolhido precisa estar no futuro' using errcode = '22023';
  end if;

  select * into v_shop from public.barbershops
  where slug = p_shop_slug and status = 'active' and is_published;
  if not found then
    raise exception 'Barbearia indisponível' using errcode = 'P0002';
  end if;

  select * into v_service from public.services
  where id = p_service_id and shop_id = v_shop.id and active;
  if not found then
    raise exception 'Serviço indisponível' using errcode = 'P0002';
  end if;

  v_local_start := p_starts_at at time zone v_shop.timezone;
  v_local_end := (p_starts_at + make_interval(mins => v_service.duration_minutes)) at time zone v_shop.timezone;
  v_weekday := extract(dow from v_local_start)::smallint;

  if v_local_start::date <> v_local_end::date
     or not exists (
       select 1 from public.business_hours h
       where h.shop_id = v_shop.id and h.weekday = v_weekday
         and v_local_start::time >= h.opens_at and v_local_end::time <= h.closes_at
     ) then
    raise exception 'Horário fora do funcionamento' using errcode = '22023';
  end if;

  insert into public.clients (shop_id, full_name, phone, email)
  values (v_shop.id, trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_customer_email), ''))
  on conflict (shop_id, phone) do update
    set full_name = excluded.full_name,
        email = coalesce(excluded.email, public.clients.email)
  returning id into v_client_id;

  for v_candidate in
    select p.id
    from public.professionals p
    join public.professional_services ps
      on ps.shop_id = p.shop_id and ps.professional_id = p.id and ps.service_id = v_service.id
    join public.professional_hours ph
      on ph.shop_id = p.shop_id and ph.professional_id = p.id and ph.weekday = v_weekday
    where p.shop_id = v_shop.id and p.active
      and (p_professional_id is null or p.id = p_professional_id)
      and v_local_start::time >= ph.opens_at and v_local_end::time <= ph.closes_at
      and not exists (
        select 1 from public.professional_time_off off
        where off.professional_id = p.id
          and tstzrange(off.starts_at, off.ends_at, '[)') &&
              tstzrange(p_starts_at, p_starts_at + make_interval(mins => v_service.duration_minutes), '[)')
      )
    order by p.display_name
  loop
    begin
      insert into public.appointments (
        shop_id, client_id, service_id, professional_id, starts_at, ends_at, customer_note
      )
      values (
        v_shop.id, v_client_id, v_service.id, v_candidate.id, p_starts_at,
        p_starts_at + make_interval(mins => v_service.duration_minutes),
        nullif(trim(p_customer_note), '')
      )
      returning id into v_appointment_id;
      return v_appointment_id;
    exception when exclusion_violation then
      continue;
    end;
  end loop;

  raise exception 'Horário não disponível para este profissional' using errcode = '23P01';
end;
$$;

revoke all on function public.create_barbershop(text, text, text) from public;
grant execute on function public.create_barbershop(text, text, text) to authenticated;
revoke all on function public.create_shop_invite(uuid, text, public.shop_role, jsonb) from public;
grant execute on function public.create_shop_invite(uuid, text, public.shop_role, jsonb) to authenticated;
revoke all on function public.accept_shop_invite(text) from public;
grant execute on function public.accept_shop_invite(text) to authenticated;
revoke all on function public.revoke_shop_invite(uuid) from public;
grant execute on function public.revoke_shop_invite(uuid) to authenticated;
revoke all on function public.get_available_slots(text, uuid, date) from public;
grant execute on function public.get_available_slots(text, uuid, date) to anon, authenticated;
revoke all on function public.create_public_booking(text, uuid, uuid, timestamptz, text, text, text, text) from public;
grant execute on function public.create_public_booking(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_shop_member(uuid) from public;
revoke all on function public.has_shop_permission(uuid, text) from public;
revoke all on function public.is_assigned_professional(uuid, uuid) from public;
grant execute on function public.is_assigned_professional(uuid, uuid) to authenticated;
revoke all on function public.complete_professional_appointment(uuid) from public;
grant execute on function public.complete_professional_appointment(uuid) to authenticated;
grant execute on function public.is_platform_admin() to anon, authenticated;
grant execute on function public.is_shop_member(uuid) to anon, authenticated;
grant execute on function public.has_shop_permission(uuid, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.barbershops enable row level security;
alter table public.shop_memberships enable row level security;
alter table public.shop_invites enable row level security;
alter table public.services enable row level security;
alter table public.professionals enable row level security;
alter table public.professional_services enable row level security;
alter table public.clients enable row level security;
alter table public.business_hours enable row level security;
alter table public.professional_hours enable row level security;
alter table public.professional_time_off enable row level security;
alter table public.appointments enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.shop_settings enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;

create policy "Profiles are visible to their account or platform admins"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (select public.is_platform_admin())
  or exists (
    select 1 from public.shop_memberships m
    where m.user_id = profiles.id
      and m.active
      and (select public.has_shop_permission(m.shop_id, 'members.manage'))
  )
);

create policy "Shops are visible to members and public listings"
on public.barbershops for select
using (
  (status = 'active' and is_published)
  or (select public.is_shop_member(id))
  or (select public.is_platform_admin())
);
create policy "Shop owners update their shop"
on public.barbershops for update to authenticated
using ((select public.has_shop_permission(id, 'shop.manage')))
with check ((select public.has_shop_permission(id, 'shop.manage')));
create policy "Platform admins manage shops"
on public.barbershops for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Members can view their shop memberships"
on public.shop_memberships for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_shop_member(shop_id)) or (select public.is_platform_admin()));
create policy "Shop managers add staff memberships"
on public.shop_memberships for insert to authenticated
with check (
  role <> 'owner'
  and (select public.has_shop_permission(shop_id, 'members.manage'))
);
create policy "Shop managers update staff memberships"
on public.shop_memberships for update to authenticated
using (
  role <> 'owner'
  and (select public.has_shop_permission(shop_id, 'members.manage'))
)
with check (
  role <> 'owner'
  and (select public.has_shop_permission(shop_id, 'members.manage'))
);
create policy "Shop managers remove staff memberships"
on public.shop_memberships for delete to authenticated
using (
  role <> 'owner'
  and (select public.has_shop_permission(shop_id, 'members.manage'))
);
create policy "Platform admins manage memberships"
on public.shop_memberships for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Shop managers view invitations"
on public.shop_invites for select to authenticated
using ((select public.has_shop_permission(shop_id, 'members.manage')) or (select public.is_platform_admin()));

create policy "Public can view active services"
on public.services for select
using (
  active and exists (
    select 1 from public.barbershops b
    where b.id = services.shop_id and b.status = 'active' and b.is_published
  )
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers manage services"
on public.services for all to authenticated
using ((select public.has_shop_permission(shop_id, 'services.manage')))
with check ((select public.has_shop_permission(shop_id, 'services.manage')));

create policy "Public can view active professionals"
on public.professionals for select
using (
  active and exists (
    select 1 from public.barbershops b
    where b.id = professionals.shop_id and b.status = 'active' and b.is_published
  )
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers manage professionals"
on public.professionals for all to authenticated
using ((select public.has_shop_permission(shop_id, 'team.manage')))
with check ((select public.has_shop_permission(shop_id, 'team.manage')));

create policy "Public can view service assignments"
on public.professional_services for select
using (
  exists (
    select 1 from public.barbershops b
    where b.id = professional_services.shop_id and b.status = 'active' and b.is_published
  )
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers manage service assignments"
on public.professional_services for all to authenticated
using ((select public.has_shop_permission(shop_id, 'team.manage')))
with check ((select public.has_shop_permission(shop_id, 'team.manage')));

create policy "Shop members view their clients"
on public.clients for select to authenticated
using ((select public.has_shop_permission(shop_id, 'clients.view')) or (select public.is_platform_admin()));
create policy "Shop members manage their clients"
on public.clients for all to authenticated
using ((select public.has_shop_permission(shop_id, 'clients.manage')))
with check ((select public.has_shop_permission(shop_id, 'clients.manage')));

create policy "Public can view published business hours"
on public.business_hours for select
using (
  exists (
    select 1 from public.barbershops b
    where b.id = business_hours.shop_id and b.status = 'active' and b.is_published
  )
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers manage business hours"
on public.business_hours for all to authenticated
using ((select public.has_shop_permission(shop_id, 'schedule.manage')))
with check ((select public.has_shop_permission(shop_id, 'schedule.manage')));

create policy "Public can view published professional hours"
on public.professional_hours for select
using (
  exists (
    select 1 from public.barbershops b
    where b.id = professional_hours.shop_id and b.status = 'active' and b.is_published
  )
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers manage professional hours"
on public.professional_hours for all to authenticated
using ((select public.has_shop_permission(shop_id, 'schedule.manage')))
with check ((select public.has_shop_permission(shop_id, 'schedule.manage')));

create policy "Shop members view time off"
on public.professional_time_off for select to authenticated
using ((select public.has_shop_permission(shop_id, 'schedule.manage')) or (select public.is_platform_admin()));
create policy "Shop managers manage time off"
on public.professional_time_off for all to authenticated
using ((select public.has_shop_permission(shop_id, 'schedule.manage')))
with check ((select public.has_shop_permission(shop_id, 'schedule.manage')));

create policy "Shop members view appointments"
on public.appointments for select to authenticated
using (
  (select public.has_shop_permission(shop_id, 'appointments.view'))
  or (select public.is_assigned_professional(shop_id, professional_id))
  or (select public.is_platform_admin())
);
create policy "Permitted staff manage appointments"
on public.appointments for update to authenticated
using ((select public.has_shop_permission(shop_id, 'appointments.manage')))
with check ((select public.has_shop_permission(shop_id, 'appointments.manage')));
create policy "Platform admins manage appointments"
on public.appointments for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Public can view active plans"
on public.plans for select
using (active or (select public.is_platform_admin()));
create policy "Platform admins manage plans"
on public.plans for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Shop owners view subscriptions"
on public.subscriptions for select to authenticated
using ((select public.has_shop_permission(shop_id, 'billing.view')) or (select public.is_platform_admin()));
create policy "Platform admins manage subscriptions"
on public.subscriptions for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Shop owners view payments"
on public.payments for select to authenticated
using ((select public.has_shop_permission(shop_id, 'billing.view')) or (select public.is_platform_admin()));
create policy "Platform admins manage payments"
on public.payments for all to authenticated
using ((select public.is_platform_admin()))
with check ((select public.is_platform_admin()));

create policy "Shop members view their settings"
on public.shop_settings for select to authenticated
using ((select public.is_shop_member(shop_id)) or (select public.is_platform_admin()));
create policy "Shop owners manage settings"
on public.shop_settings for all to authenticated
using ((select public.has_shop_permission(shop_id, 'shop.manage')))
with check ((select public.has_shop_permission(shop_id, 'shop.manage')));

create policy "Recipients and shop managers view notifications"
on public.notifications for select to authenticated
using (
  recipient_user_id = (select auth.uid())
  or (select public.is_shop_member(shop_id))
  or (select public.is_platform_admin())
);
create policy "Shop managers create notifications"
on public.notifications for insert to authenticated
with check ((select public.has_shop_permission(shop_id, 'notifications.manage')));
create policy "Recipients mark notifications read"
on public.notifications for update to authenticated
using (recipient_user_id = (select auth.uid()))
with check (recipient_user_id = (select auth.uid()));

create policy "Platform admins view audit log"
on public.audit_log for select to authenticated
using ((select public.is_platform_admin()));
create policy "Shop owners view their audit log"
on public.audit_log for select to authenticated
using (shop_id is not null and (select public.has_shop_permission(shop_id, 'audit.view')));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('barbershop-assets', 'barbershop-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Public can view barbershop assets"
on storage.objects for select
using (bucket_id = 'barbershop-assets');

create policy "Shop members upload barbershop assets"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'barbershop-assets'
  and (storage.foldername(name))[1] = 'shops'
  and public.is_shop_member(((storage.foldername(name))[2])::uuid)
);

create policy "Shop managers update barbershop assets"
on storage.objects for update to authenticated
using (
  bucket_id = 'barbershop-assets'
  and (storage.foldername(name))[1] = 'shops'
  and public.has_shop_permission(((storage.foldername(name))[2])::uuid, 'shop.manage')
)
with check (
  bucket_id = 'barbershop-assets'
  and (storage.foldername(name))[1] = 'shops'
  and public.has_shop_permission(((storage.foldername(name))[2])::uuid, 'shop.manage')
);

create policy "Shop managers delete barbershop assets"
on storage.objects for delete to authenticated
using (
  bucket_id = 'barbershop-assets'
  and (storage.foldername(name))[1] = 'shops'
  and public.has_shop_permission(((storage.foldername(name))[2])::uuid, 'shop.manage')
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;

commit;
