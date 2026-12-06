"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type AdminShop = {
  id: string;
  name: string;
  slug: string;
  status: "pending" | "active" | "suspended";
  is_published: boolean;
  created_at: string;
};

export type AdminPlan = {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  billing_interval: "month" | "year";
  active: boolean;
};

export function AdminControls({ shops, plans }: { shops: AdminShop[]; plans: AdminPlan[] }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function mutate(action: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await action();
      if (error) setMessage(error.message);
      else window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar as alterações.");
    } finally {
      setBusy(false);
    }
  }

  function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = Math.round(Number(data.get("price")) * 100);
    const interval = String(data.get("interval"));
    void mutate(() => supabase.from("plans").insert({
      name: String(data.get("name")).trim(),
      description: String(data.get("description")).trim() || null,
      price_cents: price,
      billing_interval: interval
    }));
  }

  return (
    <div className="grid gap-12 pb-16">
      {message && <p aria-live="polite" className="rounded-md border border-line bg-panel px-4 py-3 text-sm text-slate-300">{message}</p>}

      <section>
        <h2 className="text-lg font-medium">Estabelecimentos</h2>
        <div className="mt-4 divide-y divide-line border-y border-line">
          {shops.map((shop) => (
            <article className="flex flex-wrap items-center justify-between gap-4 py-4" key={shop.id}>
              <div>
                <h3 className="font-medium">{shop.name}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  /barbearia/{shop.slug} · {shop.status} · {shop.is_published ? "publicada" : "não publicada"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                {shop.status !== "active" && (
                  <button className="text-accent hover:text-blue-300 disabled:opacity-60" disabled={busy} onClick={() => void mutate(() => supabase.from("barbershops").update({ status: "active" }).eq("id", shop.id))} type="button">
                    Aprovar
                  </button>
                )}
                {shop.status !== "suspended" && (
                  <button className="text-slate-400 hover:text-white disabled:opacity-60" disabled={busy} onClick={() => void mutate(() => supabase.from("barbershops").update({ status: "suspended", is_published: false }).eq("id", shop.id))} type="button">
                    Suspender
                  </button>
                )}
                {shop.status === "active" && (
                  <button className="text-slate-400 hover:text-white disabled:opacity-60" disabled={busy} onClick={() => void mutate(() => supabase.from("barbershops").update({ is_published: !shop.is_published }).eq("id", shop.id))} type="button">
                    {shop.is_published ? "Despublicar" : "Publicar"}
                  </button>
                )}
              </div>
            </article>
          ))}
          {shops.length === 0 && <p className="py-5 text-sm text-slate-500">Nenhuma barbearia cadastrada.</p>}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium">Planos comerciais</h2>
        <form className="mt-5 grid gap-3 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_0.7fr_0.7fr_auto] lg:items-end" onSubmit={createPlan}>
          <label className="text-sm text-slate-300">Nome
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={80} name="name" required />
          </label>
          <label className="text-sm text-slate-300">Descrição
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={240} name="description" />
          </label>
          <label className="text-sm text-slate-300">Preço (R$)
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" min="0" name="price" required step="0.01" type="number" />
          </label>
          <label className="text-sm text-slate-300">Cobrança
            <select className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="interval">
              <option value="month">Mensal</option><option value="year">Anual</option>
            </select>
          </label>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={busy}>Criar plano</button>
        </form>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {plans.map((plan) => (
            <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={plan.id}>
              <div>
                <p className="font-medium">{plan.name}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {(plan.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} / {plan.billing_interval === "year" ? "ano" : "mês"}
                  {plan.description ? ` · ${plan.description}` : ""}
                </p>
              </div>
              <button className="text-sm text-slate-400 hover:text-white disabled:opacity-60" disabled={busy} onClick={() => void mutate(() => supabase.from("plans").update({ active: !plan.active }).eq("id", plan.id))} type="button">
                {plan.active ? "Desativar" : "Ativar"}
              </button>
            </li>
          ))}
          {plans.length === 0 && <li className="py-4 text-sm text-slate-500">Nenhum plano cadastrado.</li>}
        </ul>
        <p className="mt-4 text-xs leading-5 text-slate-500">A criação do plano registra preços e recursos-base no banco. Integrações de cobrança e provisionamento de assinatura dependem de gateway e configuração de servidor.</p>
      </section>
    </div>
  );
}
