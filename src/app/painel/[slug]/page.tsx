import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { firstRelation } from "@/lib/supabase/relations";
import { ShopManager, type BusinessHour, type Professional, type Service } from "./shop-manager";

type ManagerPageProps = { params: Promise<{ slug: string }> };

export default async function ManagerPage({ params }: ManagerPageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/entrar");

  const { data: shop, error: shopError } = await supabase
    .from("barbershops")
    .select("id, name, slug, status, is_published, timezone, description, address, city, state, phone, whatsapp, instagram, contact_email, cancellation_policy, logo_path")
    .eq("slug", slug)
    .maybeSingle();

  if (shopError) throw new Error(`Não foi possível carregar a barbearia: ${shopError.message}`);
  if (!shop) notFound();

  const [{ data: membership, error: membershipError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.from("shop_memberships").select("role, permissions").eq("shop_id", shop.id).eq("user_id", user.id).eq("active", true).maybeSingle(),
    supabase.from("profiles").select("platform_role").eq("id", user.id).maybeSingle()
  ]);
  if (membershipError || profileError) {
    throw new Error(`Não foi possível verificar as permissões: ${membershipError?.message ?? profileError?.message}`);
  }
  const isPlatformAdmin = profile?.platform_role === "super_admin";
  if (!membership && !isPlatformAdmin) notFound();
  const permissions = (membership?.permissions ?? {}) as Record<string, boolean>;

  const [servicesResult, professionalsResult, hoursResult, professionalHoursResult, assignmentsResult, appointmentsResult, invitesResult, membersResult] =
    await Promise.all([
      supabase.from("services").select("id, name, price_cents, duration_minutes, active").eq("shop_id", shop.id).order("name"),
      supabase.from("professionals").select("id, display_name, active").eq("shop_id", shop.id).order("display_name"),
      supabase.from("business_hours").select("id, weekday, opens_at, closes_at").eq("shop_id", shop.id).order("weekday"),
      supabase.from("professional_hours").select("id, professional_id, weekday, opens_at, closes_at").eq("shop_id", shop.id).order("weekday"),
      supabase.from("professional_services").select("professional_id, service_id").eq("shop_id", shop.id),
      supabase
        .from("appointments")
        .select("id, starts_at, ends_at, status, clients(full_name, phone), services(name), professionals(display_name)")
        .eq("shop_id", shop.id)
        .gte("starts_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order("starts_at")
        .limit(50),
      supabase.from("shop_invites").select("id, email, role, status, expires_at").eq("shop_id", shop.id).order("created_at", { ascending: false }),
      supabase.from("shop_memberships").select("id, user_id, role, permissions, active, profiles(email, full_name)").eq("shop_id", shop.id).order("created_at")
    ]);

  const resultError = [servicesResult, professionalsResult, hoursResult, professionalHoursResult, assignmentsResult, appointmentsResult, invitesResult, membersResult]
    .find((result) => result.error)?.error;
  if (resultError) throw new Error(`Não foi possível carregar os dados do painel: ${resultError.message}`);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <Link className="text-sm text-slate-400 transition hover:text-white" href="/painel">← Estabelecimentos</Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">{shop.name}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {shop.status === "active" ? "Ativa" : "Aguardando aprovação"} · {shop.is_published ? "Página publicada" : "Página não publicada"}
          </p>
        </div>
        {shop.status === "active" && shop.is_published ? (
          <Link className="rounded-md border border-line px-4 py-2 text-sm text-slate-300 transition hover:border-accent hover:text-white" href={`/barbearia/${shop.slug}`} rel="noopener noreferrer" target="_blank">
            Abrir página pública
          </Link>
        ) : (
          <span className="text-sm text-slate-500">A página será liberada após aprovação e publicação.</span>
        )}
      </header>
      <ShopManager
        appointments={(appointmentsResult.data ?? []).map((appointment) => ({
          ...appointment,
          clients: firstRelation(appointment.clients),
          services: firstRelation(appointment.services),
          professionals: firstRelation(appointment.professionals)
        }))}
        assignments={assignmentsResult.data ?? []}
        businessHours={(hoursResult.data ?? []) as BusinessHour[]}
        invitations={invitesResult.data ?? []}
        members={(membersResult.data ?? []).map((member) => ({
          ...member,
          profiles: firstRelation(member.profiles)
        }))}
        professionalHours={professionalHoursResult.data ?? []}
        professionals={(professionalsResult.data ?? []) as Professional[]}
        services={(servicesResult.data ?? []) as Service[]}
        shopId={shop.id}
        shop={shop}
        timezone={shop.timezone}
        canManageAppointments={isPlatformAdmin || membership?.role === "owner" || permissions["appointments.manage"] === true}
        canCompleteOwnAppointments={permissions["appointments.complete"] === true}
      />
    </main>
  );
}
