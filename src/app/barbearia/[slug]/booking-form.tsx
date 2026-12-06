"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Service = {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  duration_minutes: number;
};

type Professional = { id: string; display_name: string };
type Slot = { professional_id: string; professional_name: string; starts_at: string };

type BookingFormProps = {
  slug: string;
  timezone: string;
  initialDate: string;
  services: Service[];
  professionals: Professional[];
};

export function BookingForm({ slug, timezone, initialDate, services, professionals }: BookingFormProps) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [professionalFilter, setProfessionalFilter] = useState("");
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    let active = true;
    setSelectedSlot("");
    setSlots([]);
    setMessage("");

    if (!serviceId || !date) return;

    setLoadingSlots(true);
    const supabase = createClient();
    void (async () => {
      try {
        const { data, error } = await supabase.rpc("get_available_slots", {
          p_shop_slug: slug,
          p_service_id: serviceId,
          p_date: date
        });
        if (!active) return;
        if (error) {
          setMessage(`Não foi possível consultar os horários: ${error.message}`);
          return;
        }
        setSlots((data ?? []) as Slot[]);
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Não foi possível consultar os horários.");
      } finally {
        if (active) setLoadingSlots(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [date, serviceId, slug]);

  const visibleSlots = useMemo(
    () => slots.filter((slot) => !professionalFilter || slot.professional_id === professionalFilter),
    [professionalFilter, slots]
  );

  function formatTime(iso: string) {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(iso));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const chosen = visibleSlots.find((slot) => `${slot.professional_id}|${slot.starts_at}` === selectedSlot);
    if (!chosen) {
      setMessage("Escolha um horário disponível.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("create_public_booking", {
        p_shop_slug: slug,
        p_service_id: serviceId,
        p_professional_id: chosen.professional_id,
        p_starts_at: chosen.starts_at,
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_customer_email: customerEmail || null,
        p_customer_note: null
      });

      if (error) {
        setMessage(`Não foi possível confirmar: ${error.message}. Atualize os horários e tente novamente.`);
        return;
      }

      setMessage("Agendamento solicitado. Entre em contato com a barbearia para confirmar os detalhes.");
      setCustomerName("");
      setCustomerPhone("");
      setCustomerEmail("");
      setSelectedSlot("");
      setSlots((current) => current.filter((slot) => slot.starts_at !== chosen.starts_at || slot.professional_id !== chosen.professional_id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível concluir o agendamento.");
    } finally {
      setBusy(false);
    }
  }

  if (services.length === 0) {
    return <p className="mt-8 border-t border-line pt-6 text-sm text-slate-400">Esta barbearia ainda não publicou serviços.</p>;
  }

  return (
    <form className="mt-8 space-y-5 border-t border-line pt-6" onSubmit={submit}>
      <label className="block text-sm text-slate-300">
        Serviço
        <select
          className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
          onChange={(event) => setServiceId(event.target.value)}
          value={serviceId}
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name} · {(service.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · {service.duration_minutes} min
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-slate-300">
          Profissional
          <select
            className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
            onChange={(event) => setProfessionalFilter(event.target.value)}
            value={professionalFilter}
          >
            <option value="">Qualquer profissional</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>{professional.display_name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Data
          <input
            className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
            min={initialDate}
            onChange={(event) => setDate(event.target.value)}
            required
            type="date"
            value={date}
          />
        </label>
      </div>
      <label className="block text-sm text-slate-300">
        Horário
        <select
          className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
          disabled={loadingSlots || visibleSlots.length === 0}
          onChange={(event) => setSelectedSlot(event.target.value)}
          required
          value={selectedSlot}
        >
          <option value="">
            {loadingSlots ? "Buscando horários..." : visibleSlots.length ? "Selecione um horário" : "Sem horários nesta data"}
          </option>
          {visibleSlots.map((slot) => (
            <option key={`${slot.professional_id}-${slot.starts_at}`} value={`${slot.professional_id}|${slot.starts_at}`}>
              {formatTime(slot.starts_at)} · {slot.professional_name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-slate-300">
          Seu nome
          <input
            className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
            maxLength={160}
            minLength={2}
            onChange={(event) => setCustomerName(event.target.value)}
            required
            value={customerName}
          />
        </label>
        <label className="block text-sm text-slate-300">
          Telefone
          <input
            autoComplete="tel"
            className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
            maxLength={32}
            minLength={8}
            onChange={(event) => setCustomerPhone(event.target.value)}
            required
            type="tel"
            value={customerPhone}
          />
        </label>
      </div>
      <label className="block text-sm text-slate-300">
        E-mail <span className="text-slate-500">(opcional)</span>
        <input
          autoComplete="email"
          className="mt-2 w-full rounded-md border border-line bg-panel px-3 py-3 text-white outline-none focus:border-accent"
          onChange={(event) => setCustomerEmail(event.target.value)}
          type="email"
          value={customerEmail}
        />
      </label>
      {message && (
        <p aria-live="polite" className="rounded-md border border-line bg-panel px-4 py-3 text-sm text-slate-300">
          {message}
        </p>
      )}
      <button
        className="w-full rounded-md bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        disabled={busy || loadingSlots}
        type="submit"
      >
        {busy ? "Enviando..." : "Solicitar agendamento"}
      </button>
      <p className="text-xs leading-5 text-slate-500">
        O horário fica reservado como pendente até a confirmação pela barbearia.
      </p>
    </form>
  );
}
