"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Service = { id: string; name: string; price_cents: number; duration_minutes: number; active: boolean };
export type Professional = { id: string; display_name: string; active: boolean };
export type BusinessHour = { id: string; weekday: number; opens_at: string; closes_at: string };
export type Appointment = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  clients: { full_name: string; phone: string } | null;
  services: { name: string } | null;
  professionals: { display_name: string } | null;
};
type ProfessionalHour = { id: string; professional_id: string; weekday: number; opens_at: string; closes_at: string };
type Assignment = { professional_id: string; service_id: string };
type Invitation = { id: string; email: string; role: "staff" | "barber"; status: "pending" | "accepted" | "revoked"; expires_at: string };
type ShopMember = {
  id: string;
  user_id: string;
  role: "owner" | "staff" | "barber";
  permissions: Record<string, boolean>;
  active: boolean;
  profiles: { email: string; full_name: string | null } | null;
};
type ShopDetails = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  whatsapp: string | null;
  instagram: string | null;
  contact_email: string | null;
  cancellation_policy: string | null;
  logo_path: string | null;
};

const weekdays = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

type ShopManagerProps = {
  shopId: string;
  shop: ShopDetails;
  services: Service[];
  professionals: Professional[];
  businessHours: BusinessHour[];
  professionalHours: ProfessionalHour[];
  assignments: Assignment[];
  invitations: Invitation[];
  members: ShopMember[];
  appointments: Appointment[];
  timezone: string;
  canManageAppointments: boolean;
  canCompleteOwnAppointments: boolean;
};

export function ShopManager(props: ShopManagerProps) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");

  async function save(event: FormEvent<HTMLFormElement>, action: () => PromiseLike<{ error: { message: string } | null }>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { error } = await action();
      if (error) {
        setMessage(error.message);
        return;
      }
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar as alterações.");
    } finally {
      setBusy(false);
    }
  }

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

  const supabase = createClient();
  const shop = props.shop;

  return (
    <div className="grid gap-12 py-9">
      {message && (
        <p aria-live="polite" className="rounded-md border border-line bg-panel px-4 py-3 text-sm text-slate-300">
          {message}
        </p>
      )}

      <section>
        <h2 className="text-lg font-medium">Perfil do estabelecimento</h2>
        <p className="mt-1 text-sm text-slate-400">Essas informações aparecem na página pública de agendamento.</p>
        <form
          className="mt-5 grid gap-4 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void mutate(async () => {
              const logo = data.get("logo");
              let logoPath = shop.logo_path;
              let uploadedPath: string | null = null;

              if (logo instanceof File && logo.size > 0) {
                const extensions: Record<string, string> = {
                  "image/jpeg": "jpg",
                  "image/png": "png",
                  "image/webp": "webp"
                };
                const extension = extensions[logo.type];
                if (!extension || logo.size > 5 * 1024 * 1024) {
                  return { error: { message: "Use uma imagem JPG, PNG ou WebP de até 5 MB." } };
                }

                uploadedPath = `shops/${shop.id}/logo-${crypto.randomUUID()}.${extension}`;
                const { error: uploadError } = await supabase.storage
                  .from("barbershop-assets")
                  .upload(uploadedPath, logo, { contentType: logo.type, upsert: false });
                if (uploadError) return { error: uploadError };
                logoPath = uploadedPath;
              }

              const { error } = await supabase.from("barbershops").update({
                name: String(data.get("name")).trim(),
                description: String(data.get("description")).trim() || null,
                address: String(data.get("address")).trim() || null,
                city: String(data.get("city")).trim() || null,
                state: String(data.get("state")).trim().toUpperCase() || null,
                phone: String(data.get("phone")).trim() || null,
                whatsapp: String(data.get("whatsapp")).trim() || null,
                instagram: String(data.get("instagram")).trim() || null,
                contact_email: String(data.get("contact_email")).trim() || null,
                cancellation_policy: String(data.get("cancellation_policy")).trim() || null,
                logo_path: logoPath
              }).eq("id", shop.id);

              if (error && uploadedPath) {
                const { error: cleanupError } = await supabase.storage.from("barbershop-assets").remove([uploadedPath]);
                if (cleanupError) {
                  return { error: { message: `${error.message}; não foi possível remover a imagem enviada: ${cleanupError.message}` } };
                }
              }
              return { error };
            });
          }}
        >
          <label className="text-sm text-slate-300">Nome
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" defaultValue={shop.name} maxLength={120} minLength={2} name="name" required />
          </label>
          <label className="text-sm text-slate-300">Logotipo <span className="text-slate-500">(JPG, PNG ou WebP, até 5 MB)</span>
            <input accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-sm text-slate-400 file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:text-slate-200" name="logo" type="file" />
          </label>
          <label className="text-sm text-slate-300 sm:col-span-2">Descrição
            <textarea className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={1000} name="description" rows={3} defaultValue={shop.description ?? ""} />
          </label>
          <label className="text-sm text-slate-300 sm:col-span-2">Endereço
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={240} name="address" defaultValue={shop.address ?? ""} />
          </label>
          <label className="text-sm text-slate-300">Cidade
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={120} name="city" defaultValue={shop.city ?? ""} />
          </label>
          <label className="text-sm text-slate-300">Estado
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={2} name="state" defaultValue={shop.state ?? ""} />
          </label>
          <label className="text-sm text-slate-300">Telefone
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={32} name="phone" type="tel" defaultValue={shop.phone ?? ""} />
          </label>
          <label className="text-sm text-slate-300">WhatsApp
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={32} name="whatsapp" type="tel" defaultValue={shop.whatsapp ?? ""} />
          </label>
          <label className="text-sm text-slate-300">Instagram
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={80} name="instagram" defaultValue={shop.instagram ?? ""} />
          </label>
          <label className="text-sm text-slate-300">E-mail de contato
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" name="contact_email" type="email" defaultValue={shop.contact_email ?? ""} />
          </label>
          <label className="text-sm text-slate-300 sm:col-span-2">Política de cancelamento
            <textarea className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={1000} name="cancellation_policy" rows={2} defaultValue={shop.cancellation_policy ?? ""} />
          </label>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60 sm:col-span-2 sm:justify-self-start" disabled={busy}>Salvar perfil</button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-medium">Serviços</h2>
        <p className="mt-1 text-sm text-slate-400">Defina os preços e a duração exibidos na página de agendamento.</p>
        <form
          className="mt-5 grid gap-3 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-[1.4fr_1fr_0.7fr_auto] sm:items-end"
          onSubmit={(event) => {
            const form = event.currentTarget;
            const data = new FormData(form);
            const price = Math.round(Number(data.get("price")) * 100);
            const duration = Number(data.get("duration"));
            void save(event, () => supabase.from("services").insert({
              shop_id: props.shopId,
              name: String(data.get("name")).trim(),
              price_cents: price,
              duration_minutes: duration
            }));
          }}
        >
          <label className="text-sm text-slate-300">Nome
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" maxLength={100} minLength={2} name="name" required />
          </label>
          <label className="text-sm text-slate-300">Preço (R$)
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" min="0" name="price" required step="0.01" type="number" />
          </label>
          <label className="text-sm text-slate-300">Duração (min)
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" max="480" min="5" name="duration" required step="5" type="number" />
          </label>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={busy}>Adicionar</button>
        </form>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {props.services.map((service) => (
            <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={service.id}>
              <div>
                <p className="font-medium">{service.name}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {(service.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · {service.duration_minutes} min
                </p>
              </div>
              <button
                className="text-sm text-slate-400 transition hover:text-white disabled:opacity-60"
                disabled={busy}
                onClick={() => void mutate(() => supabase.from("services").update({ active: !service.active }).eq("shop_id", props.shopId).eq("id", service.id))}
                type="button"
              >
                {service.active ? "Desativar" : "Ativar"}
              </button>
            </li>
          ))}
          {props.services.length === 0 && <li className="py-4 text-sm text-slate-500">Nenhum serviço cadastrado.</li>}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-medium">Profissionais</h2>
        <p className="mt-1 text-sm text-slate-400">Cadastre a equipe e associe cada pessoa aos serviços que atende.</p>
        <form
          className="mt-5 flex flex-wrap gap-3 rounded-lg border border-line bg-panel/70 p-4"
          onSubmit={(event) => {
            const form = event.currentTarget;
            const name = new FormData(form).get("professional");
            void save(event, () => supabase.from("professionals").insert({ shop_id: props.shopId, display_name: String(name).trim() }));
          }}
        >
          <input className="min-w-0 flex-1 rounded-md border border-line bg-ink px-3 py-2.5 text-sm text-white outline-none focus:border-accent" maxLength={120} minLength={2} name="professional" placeholder="Nome do profissional" required />
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={busy}>Adicionar</button>
        </form>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {props.professionals.map((professional) => (
            <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={professional.id}>
              <span className="font-medium">{professional.display_name}</span>
              <button className="text-sm text-slate-400 hover:text-white disabled:opacity-60" disabled={busy} onClick={() => void mutate(() => supabase.from("professionals").update({ active: !professional.active }).eq("shop_id", props.shopId).eq("id", professional.id))} type="button">
                {professional.active ? "Desativar" : "Ativar"}
              </button>
            </li>
          ))}
          {props.professionals.length === 0 && <li className="py-4 text-sm text-slate-500">Nenhum profissional cadastrado.</li>}
        </ul>

        {props.services.length > 0 && props.professionals.length > 0 && (
          <form
            className="mt-5 flex flex-wrap gap-3 rounded-lg border border-line bg-panel/70 p-4"
            onSubmit={(event) => {
              const data = new FormData(event.currentTarget);
              void save(event, () => supabase.from("professional_services").insert({
                shop_id: props.shopId,
                service_id: String(data.get("service")),
                professional_id: String(data.get("professional"))
              }));
            }}
          >
            <select className="min-w-[10rem] flex-1 rounded-md border border-line bg-ink px-3 py-2.5 text-sm text-white" name="professional" required>
              {props.professionals.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}
            </select>
            <select className="min-w-[10rem] flex-1 rounded-md border border-line bg-ink px-3 py-2.5 text-sm text-white" name="service" required>
              {props.services.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <button className="rounded-md border border-line px-4 py-2.5 text-sm text-slate-200 hover:border-accent disabled:opacity-60" disabled={busy}>Associar serviço</button>
          </form>
        )}
        {props.assignments.length > 0 && (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {props.assignments.map((assignment) => {
              const professional = props.professionals.find((item) => item.id === assignment.professional_id);
              const service = props.services.find((item) => item.id === assignment.service_id);
              return (
                <li className="flex items-center justify-between gap-4 py-3 text-sm" key={`${assignment.professional_id}-${assignment.service_id}`}>
                  <span>{professional?.display_name} · {service?.name}</span>
                  <button className="text-slate-500 hover:text-white" onClick={() => void mutate(() => supabase.from("professional_services").delete().eq("shop_id", props.shopId).eq("professional_id", assignment.professional_id).eq("service_id", assignment.service_id))} type="button">Remover</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-medium">Acessos da equipe</h2>
        <p className="mt-1 text-sm text-slate-400">Gere um convite individual. O link expira em sete dias; envie-o ao profissional por um canal confiável.</p>
        <form
          className="mt-5 grid gap-4 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const permissions = Object.fromEntries(data.getAll("permissions").map((permission) => [String(permission), true]));
            setBusy(true);
            setMessage("");
            void (async () => {
              try {
                const { data: token, error } = await supabase.rpc("create_shop_invite", {
                  p_shop_id: props.shopId,
                  p_email: String(data.get("email")).trim(),
                  p_role: String(data.get("role")),
                  p_permissions: permissions
                });
                if (error) {
                  setMessage(error.message);
                  return;
                }
                setInviteUrl(`${window.location.origin}/convite?token=${encodeURIComponent(token)}`);
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Não foi possível gerar o convite.");
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <label className="text-sm text-slate-300">E-mail do profissional
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white outline-none focus:border-accent" name="email" required type="email" />
          </label>
          <label className="text-sm text-slate-300">Função
            <select className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="role">
              <option value="barber">Barbeiro</option><option value="staff">Funcionário</option>
            </select>
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm text-slate-300">Permissões</legend>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
              {[
                ["appointments.view", "Ver agendamentos"],
                ["appointments.manage", "Gerenciar agendamentos"],
                ["appointments.complete", "Concluir próprios atendimentos"],
                ["clients.view", "Ver dados de clientes"],
                ["clients.manage", "Gerenciar clientes"],
                ["schedule.manage", "Gerenciar horários"]
              ].map(([permission, label]) => (
                <label className="flex items-center gap-2 text-sm text-slate-400" key={permission}>
                  <input className="accent-accent" name="permissions" type="checkbox" value={permission} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60 sm:col-span-2 sm:justify-self-start" disabled={busy}>
            {busy ? "Gerando..." : "Gerar convite"}
          </button>
        </form>
        {inviteUrl && (
          <div className="mt-4 rounded-md border border-line bg-panel p-4">
            <p className="text-sm text-slate-300">Link de uso único. A pessoa deve entrar com o e-mail convidado.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <input aria-label="Link do convite" className="min-w-0 flex-1 rounded-md border border-line bg-ink px-3 py-2 text-xs text-slate-300" readOnly value={inviteUrl} />
              <button
                className="rounded-md border border-line px-3 py-2 text-sm text-white hover:border-accent"
                onClick={() => {
                  void navigator.clipboard.writeText(inviteUrl).then(
                    () => setMessage("Link copiado."),
                    (error: unknown) => setMessage(error instanceof Error ? error.message : "Não foi possível copiar o link.")
                  );
                }}
                type="button"
              >
                Copiar link
              </button>
            </div>
          </div>
        )}
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {props.invitations.map((invite) => (
            <li className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm" key={invite.id}>
              <span>{invite.email} · {invite.role === "barber" ? "Barbeiro" : "Funcionário"} · {invite.status}</span>
              {invite.status === "pending" && (
                <button className="text-slate-500 hover:text-white" disabled={busy} onClick={() => void mutate(() => supabase.rpc("revoke_shop_invite", { p_invite_id: invite.id }))} type="button">Revogar</button>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-7 divide-y divide-line border-y border-line">
          {props.members.map((member) => {
            const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
            return (
              <article className="grid gap-4 py-4 sm:grid-cols-[1fr_auto]" key={member.id}>
                <div>
                  <p className="font-medium">{profile?.full_name || profile?.email || "Membro da equipe"}</p>
                  <p className="mt-1 text-sm text-slate-400">{profile?.email} · {member.role === "owner" ? "Proprietário" : member.role === "barber" ? "Barbeiro" : "Funcionário"}</p>
                </div>
                {member.role !== "owner" && (
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-2 text-slate-400">
                      <input
                        checked={member.active}
                        className="accent-accent"
                        disabled={busy}
                        onChange={(event) => void mutate(() => supabase.from("shop_memberships").update({ active: event.target.checked }).eq("shop_id", props.shopId).eq("id", member.id))}
                        type="checkbox"
                      />
                      Acesso ativo
                    </label>
                    <select
                      aria-label={`Função de ${profile?.email ?? "membro"}`}
                      className="rounded-md border border-line bg-ink px-2 py-1 text-slate-200"
                      disabled={busy}
                      onChange={(event) => void mutate(() => supabase.from("shop_memberships").update({ role: event.target.value }).eq("shop_id", props.shopId).eq("id", member.id))}
                      value={member.role}
                    >
                      <option value="barber">Barbeiro</option><option value="staff">Funcionário</option>
                    </select>
                    <button className="text-slate-500 hover:text-white" disabled={busy} onClick={() => void mutate(() => supabase.from("shop_memberships").delete().eq("shop_id", props.shopId).eq("id", member.id))} type="button">Remover</button>
                  </div>
                )}
                {member.role !== "owner" && (
                  <div className="flex flex-wrap gap-x-5 gap-y-3 sm:col-span-2">
                    {[
                      ["appointments.view", "Ver agenda"],
                      ["appointments.manage", "Gerenciar agenda"],
                      ["appointments.complete", "Concluir próprios atendimentos"],
                      ["clients.view", "Ver clientes"],
                      ["clients.manage", "Gerenciar clientes"],
                      ["schedule.manage", "Gerenciar horários"]
                    ].map(([permission, label]) => (
                      <label className="flex items-center gap-2 text-xs text-slate-500" key={permission}>
                        <input
                          checked={member.permissions?.[permission] === true}
                          className="accent-accent"
                          disabled={busy || !member.active}
                          onChange={(event) => {
                            const permissions = { ...member.permissions, [permission]: event.target.checked };
                            void mutate(() => supabase.from("shop_memberships").update({ permissions }).eq("shop_id", props.shopId).eq("id", member.id));
                          }}
                          type="checkbox"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
          {props.members.length === 0 && <p className="py-4 text-sm text-slate-500">Nenhum membro cadastrado.</p>}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-medium">Funcionamento da barbearia</h2>
        <p className="mt-1 text-sm text-slate-400">Adicione um ou mais períodos por dia para configurar intervalos e pausas.</p>
        <form
          className="mt-5 grid gap-3 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            const data = new FormData(event.currentTarget);
            void save(event, () => supabase.from("business_hours").insert({
              shop_id: props.shopId,
              weekday: Number(data.get("weekday")),
              opens_at: data.get("opens"),
              closes_at: data.get("closes")
            }));
          }}
        >
          <label className="text-sm text-slate-300">Dia
            <select className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="weekday">
              {weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Abre
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="opens" required type="time" />
          </label>
          <label className="text-sm text-slate-300">Fecha
            <input className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="closes" required type="time" />
          </label>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={busy}>Adicionar período</button>
        </form>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {props.businessHours.map((hour) => (
            <li className="flex justify-between gap-4 py-3 text-sm" key={hour.id}>
              <span>{weekdays[hour.weekday]}</span><span className="text-slate-400">{hour.opens_at.slice(0, 5)}–{hour.closes_at.slice(0, 5)}</span>
              <button className="text-slate-500 hover:text-white" onClick={() => void mutate(() => supabase.from("business_hours").delete().eq("shop_id", props.shopId).eq("id", hour.id))} type="button">Remover</button>
            </li>
          ))}
          {props.businessHours.length === 0 && <li className="py-4 text-sm text-slate-500">Configure os dias e horários de atendimento.</li>}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-medium">Disponibilidade da equipe</h2>
        <p className="mt-1 text-sm text-slate-400">Informe os períodos de trabalho de cada profissional.</p>
        <form
          className="mt-5 grid gap-3 rounded-lg border border-line bg-panel/70 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
          onSubmit={(event) => {
            const data = new FormData(event.currentTarget);
            void save(event, () => supabase.from("professional_hours").insert({
              shop_id: props.shopId,
              professional_id: String(data.get("professional")),
              weekday: Number(data.get("weekday")),
              opens_at: data.get("opens"),
              closes_at: data.get("closes")
            }));
          }}
        >
          <label className="text-sm text-slate-300">Profissional
            <select className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="professional" required>
              {props.professionals.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Dia
            <select className="mt-2 w-full rounded-md border border-line bg-ink px-3 py-2.5 text-white" name="weekday">
              {weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-300">Período
            <span className="mt-2 flex gap-2">
              <input aria-label="Início do período" className="min-w-0 flex-1 rounded-md border border-line bg-ink px-2 py-2.5 text-white" name="opens" required type="time" />
              <input aria-label="Fim do período" className="min-w-0 flex-1 rounded-md border border-line bg-ink px-2 py-2.5 text-white" name="closes" required type="time" />
            </span>
          </label>
          <button className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={busy || props.professionals.length === 0}>Adicionar horário</button>
        </form>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {props.professionalHours.map((hour) => {
            const professional = props.professionals.find((item) => item.id === hour.professional_id);
            return (
              <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={hour.id}>
                <span>{professional?.display_name} · {weekdays[hour.weekday]}</span>
                <span className="text-slate-400">{hour.opens_at.slice(0, 5)}–{hour.closes_at.slice(0, 5)}</span>
                <button className="text-slate-500 hover:text-white" onClick={() => void mutate(() => supabase.from("professional_hours").delete().eq("shop_id", props.shopId).eq("id", hour.id))} type="button">Remover</button>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-medium">Próximos agendamentos</h2>
        <p className="mt-1 text-sm text-slate-400">Os horários são exibidos no fuso local da barbearia.</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {props.appointments.map((appointment) => (
            <li className="flex flex-wrap items-center justify-between gap-4 py-4" key={appointment.id}>
              <div>
                <p className="font-medium">{appointment.clients?.full_name ?? "Cliente"} · {appointment.services?.name ?? "Serviço"}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short", timeZone: props.timezone }).format(new Date(appointment.starts_at))}
                  {" · "}{appointment.professionals?.display_name ?? "Profissional"} · {appointment.status}
                </p>
              </div>
              {props.canManageAppointments && ["pending", "confirmed"].includes(appointment.status) && (
                <div className="flex gap-3 text-sm">
                  {appointment.status === "pending" && (
                    <button className="text-accent hover:text-blue-300" disabled={busy} onClick={() => void mutate(() => supabase.from("appointments").update({ status: "confirmed" }).eq("shop_id", props.shopId).eq("id", appointment.id))} type="button">Confirmar</button>
                  )}
                  <button className="text-slate-400 hover:text-white" disabled={busy} onClick={() => void mutate(() => supabase.from("appointments").update({ status: "cancelled" }).eq("shop_id", props.shopId).eq("id", appointment.id))} type="button">Cancelar</button>
                  <button className="text-slate-400 hover:text-white" disabled={busy} onClick={() => void mutate(() => supabase.from("appointments").update({ status: "completed" }).eq("shop_id", props.shopId).eq("id", appointment.id))} type="button">Concluir</button>
                </div>
              )}
              {!props.canManageAppointments && props.canCompleteOwnAppointments &&
                appointment.status === "confirmed" && new Date(appointment.starts_at) <= new Date() && (
                  <button
                    className="text-sm text-accent hover:text-blue-300"
                    disabled={busy}
                    onClick={() => void mutate(() => supabase.rpc("complete_professional_appointment", { p_appointment_id: appointment.id }))}
                    type="button"
                  >
                    Concluir atendimento
                  </button>
                )}
            </li>
          ))}
          {props.appointments.length === 0 && <li className="py-4 text-sm text-slate-500">Não há próximos agendamentos.</li>}
        </ul>
      </section>
      <p className="border-t border-line pt-5 text-xs text-slate-500">{shop.name} · Alterações protegidas pelo Supabase Row Level Security.</p>
    </div>
  );
}
