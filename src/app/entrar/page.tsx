"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function SignInForm() {
  const searchParams = useSearchParams();
  const isSignUp = searchParams.get("cadastro") === "1";
  const requestedNext = searchParams.get("next");
  const nextPath = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/painel";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);

    try {
      const supabase = createClient();
      const result = isSignUp
        ? await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` }
          })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) {
        setMessage(result.error.message);
        return;
      }

      if (isSignUp && !result.data.session) {
        setMessage("Verifique seu e-mail para confirmar a conta e continuar.");
        return;
      }

      window.location.assign(nextPath);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível concluir a solicitação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-6 py-16">
      <section className="w-full max-w-md">
        <Link className="text-lg font-semibold tracking-tight" href="/">
          agendas<span className="text-accent">.</span>
        </Link>
        <div className="mt-10 border-t border-line pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            {isSignUp ? "Novo estabelecimento" : "Área de acesso"}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            {isSignUp ? "Crie sua conta" : "Bem-vindo de volta"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {isSignUp
              ? "Cadastre o acesso do responsável pela barbearia. As informações do estabelecimento serão configuradas em seguida."
              : "Entre para continuar a configuração e gerenciar sua barbearia."}
          </p>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <label className="block text-sm text-slate-300">
              E-mail
              <input
                autoComplete="email"
                className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-accent"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <label className="block text-sm text-slate-300">
              Senha
              <input
                autoComplete={isSignUp ? "new-password" : "current-password"}
                className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-accent"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            {message && (
              <p aria-live="polite" className="rounded-md border border-line bg-panel px-3 py-3 text-sm text-slate-300">
                {message}
              </p>
            )}
            <button
              className="w-full rounded-md bg-accent px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 disabled:cursor-wait disabled:opacity-60"
              disabled={busy}
              type="submit"
            >
              {busy ? "Aguarde..." : isSignUp ? "Criar conta" : "Entrar"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            {isSignUp ? "Já tem uma conta?" : "Ainda não tem uma conta?"}{" "}
            <Link
              className="text-white underline decoration-slate-600 underline-offset-4 hover:decoration-accent"
              href={
                isSignUp
                  ? `/entrar${requestedNext ? `?next=${encodeURIComponent(nextPath)}` : ""}`
                  : `/entrar?cadastro=1${requestedNext ? `&next=${encodeURIComponent(nextPath)}` : ""}`
              }
            >
              {isSignUp ? "Entrar" : "Criar conta"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<main className="p-8 text-slate-400">Carregando...</main>}>
      <SignInForm />
    </Suspense>
  );
}
