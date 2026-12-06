import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { firstRelation } from "@/lib/supabase/relations";
import { AdminControls, type AdminPlan, type AdminShop } from "./admin-controls";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/entrar");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("platform_role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) throw new Error(`Não foi possível validar o perfil: ${profileError.message}`);
  if (profile?.platform_role !== "super_admin") redirect("/painel");

  const [shopsResult, plansResult, subscriptionsResult, paymentsResult] = await Promise.all([
    supabase.from("barbershops").select("id, name, slug, status, is_published, created_at").order("created_at", { ascending: false }),
    supabase.from("plans").select("id, name, description, price_cents, billing_interval, active").order("price_cents"),
    supabase.from("subscriptions").select("status, plans(price_cents, billing_interval)"),
    supabase.from("payments").select("amount_cents, status")
  ]);
  const error = [shopsResult, plansResult, subscriptionsResult, paymentsResult].find((item) => item.error)?.error;
  if (error) throw new Error(`Não foi possível carregar os indicadores da plataforma: ${error.message}`);

  const shops = (shopsResult.data ?? []) as AdminShop[];
  const plans = (plansResult.data ?? []) as AdminPlan[];
  const subscriptions = (subscriptionsResult.data ?? []).map((subscription) => ({
    ...subscription,
    plans: firstRelation(subscription.plans)
  }));
  const payments = paymentsResult.data ?? [];
  const activeShops = shops.filter((shop) => shop.status === "active").length;
  const trials = subscriptions.filter((subscription) => subscription.status === "trialing").length;
  const pastDue = subscriptions.filter((subscription) => subscription.status === "past_due").length;
  const activeSubscriptions = subscriptions.filter((subscription) => subscription.status === "active").length;
  const cancellations = subscriptions.filter((subscription) => subscription.status === "cancelled").length;
  const mrrCents = subscriptions.reduce((total, subscription) => {
    if (!["active", "trialing"].includes(subscription.status) || !subscription.plans) return total;
    return total + Math.round(
      subscription.plans.price_cents / (subscription.plans.billing_interval === "year" ? 12 : 1)
    );
  }, 0);
  const paidCents = payments.filter((payment) => payment.status === "paid")
    .reduce((total, payment) => total + payment.amount_cents, 0);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-6 py-8">
      <header className="flex items-center justify-between border-b border-line pb-6">
        <div>
          <Link className="text-sm text-slate-400 transition hover:text-white" href="/painel">← Painel</Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">Administração da plataforma</h1>
        </div>
        <span className="rounded-full border border-line px-3 py-1 text-xs text-accent">Super admin</span>
      </header>

      <section className="grid gap-5 py-8 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Barbearias", shops.length.toString()],
          ["Ativas", activeShops.toString()],
          ["Em teste", trials.toString()],
          ["Inadimplentes", pastDue.toString()],
          ["Assinaturas ativas", activeSubscriptions.toString()],
          ["Cancelamentos", cancellations.toString()],
          ["MRR estimado", (mrrCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })],
          ["Pagamentos recebidos", (paidCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })]
        ].map(([label, value]) => (
          <article className="border-t border-line pt-4" key={label}>
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          </article>
        ))}
      </section>
      <AdminControls plans={plans} shops={shops} />
    </main>
  );
}
