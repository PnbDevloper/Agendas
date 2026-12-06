import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { firstRelation } from "@/lib/supabase/relations";
import { BookingForm } from "./booking-form";

type ShopPageProps = { params: Promise<{ slug: string }> };

export default async function ShopPage({ params }: ShopPageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: shop, error } = await supabase
    .from("barbershops")
    .select("id, name, slug, description, address, city, state, phone, whatsapp, instagram, logo_path, timezone, cancellation_policy")
    .eq("slug", slug)
    .eq("status", "active")
    .eq("is_published", true)
    .maybeSingle();

  if (error) {
    throw new Error(`Não foi possível carregar a página da barbearia: ${error.message}`);
  }
  if (!shop) notFound();

  const [{ data: services, error: serviceError }, { data: professionalServices, error: professionalError }] =
    await Promise.all([
      supabase
        .from("services")
        .select("id, name, description, price_cents, duration_minutes")
        .eq("shop_id", shop.id)
        .eq("active", true)
        .order("name"),
      supabase
        .from("professional_services")
        .select("professional_id, professionals(id, display_name)")
        .eq("shop_id", shop.id)
    ]);

  if (serviceError || professionalError) {
    throw new Error(`Não foi possível carregar os serviços: ${serviceError?.message ?? professionalError?.message}`);
  }

  const professionalsById = new Map<string, { id: string; display_name: string }>();
  for (const assignment of professionalServices ?? []) {
    const professional = firstRelation(assignment.professionals);
    if (professional) professionalsById.set(professional.id, professional);
  }
  const professionals = Array.from(professionalsById.values());
  const logoUrl = shop.logo_path
    ? supabase.storage.from("barbershop-assets").getPublicUrl(shop.logo_path).data.publicUrl
    : null;
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: shop.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const initialDate = `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}`;

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 py-10">
      <header className="flex items-center gap-4 border-b border-line pb-7">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="h-14 w-14 rounded-full border border-line object-cover" src={logoUrl} />
        ) : (
          <div aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-full border border-line bg-panel text-lg font-semibold text-accent">
            {shop.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Agendamento online</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{shop.name}</h1>
        </div>
      </header>

      <section className="py-8">
        {shop.description && <p className="max-w-2xl leading-7 text-slate-400">{shop.description}</p>}
        {(shop.address || shop.city || shop.state) && (
          <p className="mt-4 text-sm text-slate-400">
            {[shop.address, shop.city, shop.state].filter(Boolean).join(" · ")}
          </p>
        )}
        <BookingForm
          initialDate={initialDate}
          professionals={professionals}
          services={services ?? []}
          slug={shop.slug}
          timezone={shop.timezone}
        />
        {shop.cancellation_policy && (
          <div className="mt-8 border-t border-line pt-5">
            <h2 className="text-sm font-medium">Política de cancelamento</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">{shop.cancellation_policy}</p>
          </div>
        )}
        {(shop.whatsapp || shop.phone || shop.instagram) && (
          <div className="mt-10 border-t border-line pt-6">
            <h2 className="text-sm font-medium">Dúvidas?</h2>
            <div className="mt-3 flex flex-wrap gap-5 text-sm text-slate-400">
              {shop.whatsapp && <a className="hover:text-white" href={`https://wa.me/${shop.whatsapp.replace(/\D/g, "")}`}>WhatsApp</a>}
              {shop.phone && <a className="hover:text-white" href={`tel:${shop.phone}`}>{shop.phone}</a>}
              {shop.instagram && <a className="hover:text-white" href={`https://instagram.com/${shop.instagram.replace(/^@/, "")}`}>Instagram</a>}
            </div>
          </div>
        )}
      </section>
      <footer className="border-t border-line py-5 text-xs text-slate-500">Agendamento com Agendas.</footer>
    </main>
  );
}
