"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function ShopSetupForm() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function updateName(value: string) {
    setName(value);
    setSlug(
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60)
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("create_barbershop", {
        p_name: name,
        p_slug: slug,
        p_contact_email: contactEmail || null
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível criar o estabelecimento.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-6 max-w-lg space-y-4" onSubmit={submit}>
      <label className="block text-sm text-slate-300">
        Nome da barbearia
        <input
          className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
          maxLength={120}
          minLength={2}
          onChange={(event) => updateName(event.target.value)}
          required
          value={name}
        />
      </label>
      <label className="block text-sm text-slate-300">
        Endereço da página
        <div className="mt-2 flex items-center rounded-md border border-line bg-panel px-3 text-sm text-slate-500 focus-within:border-accent">
          <span className="shrink-0">/barbearia/</span>
          <input
            aria-label="Endereço da página"
            className="min-w-0 flex-1 bg-transparent py-3 text-white outline-none"
            maxLength={60}
            onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
            value={slug}
          />
        </div>
      </label>
      <label className="block text-sm text-slate-300">
        E-mail de contato <span className="text-slate-500">(opcional)</span>
        <input
          className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
          onChange={(event) => setContactEmail(event.target.value)}
          type="email"
          value={contactEmail}
        />
      </label>
      {message && (
        <p aria-live="polite" className="rounded-md border border-line bg-panel px-3 py-3 text-sm text-slate-300">
          {message}
        </p>
      )}
      <button
        className="rounded-md bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 disabled:opacity-60"
        disabled={busy}
        type="submit"
      >
        {busy ? "Criando..." : "Criar estabelecimento"}
      </button>
    </form>
  );
}
