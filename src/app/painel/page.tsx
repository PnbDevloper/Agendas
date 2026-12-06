import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ShopSetupForm } from "./shop-setup-form";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/entrar");
  }

  const [{ data: memberships, error: membershipError }, { data: profile, error: profileError }] = await Promise.all([
    supabase
    .from("shop_memberships")
    .select("shop_id, role, barbershops(name, slug, status)")
    .eq("user_id", user.id)
    .eq("active", true),
    supabase.from("profiles").select("platform_role").eq("id", user.id).maybeSingle()
  ]);

  if (membershipError) {
    throw new Error(`Não foi possível carregar os estabelecimentos: ${membershipError.message}`);
  }
  if (profileError) {
    throw new Error(`Não foi possível carregar o perfil: ${profileError.message}`);
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
      <header className="flex items-center justify-between border-b border-line pb-6">
        <Link className="text-lg font-semibold tracking-tight" href="/">
          agendas<span className="text-accent">.</span>
        </Link>
        <div className="flex items-center gap-5">
          {profile?.platform_role === "super_admin" && <Link className="text-sm text-accent hover:text-blue-300" href="/admin">Administração</Link>}
          <form action="/auth/signout" method="post">
            <button className="text-sm text-slate-400 transition hover:text-white" type="submit">Sair</button>
          </form>
        </div>
      </header>

      <section className="py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Painel</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Seus estabelecimentos</h1>
        <p className="mt-3 text-sm text-slate-400">{user.email}</p>

        {memberships.length === 0 ? (
          <div className="mt-8 border-t border-line py-8">
            <h2 className="text-lg font-medium">Configure sua barbearia</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
              Comece criando o perfil da barbearia. Depois você poderá configurar serviços, equipe e agenda.
            </p>
            <ShopSetupForm />
          </div>
        ) : (
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {memberships.map((membership) => {
              const shop = Array.isArray(membership.barbershops) ? membership.barbershops[0] : membership.barbershops;
              if (!shop) return null;

              return (
                <li className="flex flex-wrap items-center justify-between gap-4 py-5" key={membership.shop_id}>
                  <div>
                    <h2 className="font-medium">{shop.name}</h2>
                    <p className="mt-1 text-sm text-slate-400">
                      {membership.role === "owner" ? "Proprietário" : "Equipe"} · {shop.status}
                    </p>
                  </div>
                  <Link className="text-sm text-accent hover:text-blue-300" href={`/painel/${shop.slug}`}>
                    Abrir painel <span aria-hidden="true">→</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
