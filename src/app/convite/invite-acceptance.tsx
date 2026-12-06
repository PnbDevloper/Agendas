"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function InviteAcceptance({ token }: { token: string }) {
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void createClient().auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage(error.message);
      setEmail(data.user?.email ?? null);
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : "Não foi possível verificar a sessão.");
    });
    return () => { active = false; };
  }, []);

  async function accept() {
    if (!token) {
      setMessage("O link do convite está incompleto.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("accept_shop_invite", { p_token: token });
      if (error) {
        setMessage(error.message);
        return;
      }
      window.location.assign("/painel");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível aceitar o convite.");
    } finally {
      setBusy(false);
    }
  }

  const nextPath = `/convite?token=${encodeURIComponent(token)}`;

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6 py-16">
      <section className="w-full max-w-lg border-t border-line pt-8">
        <Link className="text-lg font-semibold tracking-tight" href="/">agendas<span className="text-accent">.</span></Link>
        <p className="mt-10 text-xs font-semibold uppercase tracking-[0.18em] text-accent">Acesso à equipe</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Convite para uma barbearia</h1>
        {email ? (
          <>
            <p className="mt-4 text-sm leading-6 text-slate-400">
              Você está autenticado como <span className="text-slate-200">{email}</span>. O convite só pode ser aceito pela conta para a qual foi enviado.
            </p>
            <button className="mt-7 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 disabled:opacity-60" disabled={busy} onClick={() => void accept()} type="button">
              {busy ? "Verificando..." : "Aceitar convite"}
            </button>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm leading-6 text-slate-400">Entre ou crie uma conta usando o e-mail que recebeu o convite.</p>
            <div className="mt-7 flex flex-wrap gap-4">
              <Link className="rounded-md bg-accent px-5 py-3 text-sm font-semibold text-slate-950" href={`/entrar?next=${encodeURIComponent(nextPath)}`}>Entrar</Link>
              <Link className="rounded-md border border-line px-5 py-3 text-sm text-white hover:border-accent" href={`/entrar?cadastro=1&next=${encodeURIComponent(nextPath)}`}>Criar conta</Link>
            </div>
          </>
        )}
        {message && <p aria-live="polite" className="mt-5 rounded-md border border-line bg-panel px-4 py-3 text-sm text-slate-300">{message}</p>}
      </section>
    </main>
  );
}
