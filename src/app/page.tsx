import Link from "next/link";

const steps = [
  ["01", "Organize a operação", "Serviços, equipe e horários em um só lugar."],
  ["02", "Compartilhe seu link", "Seus clientes escolhem o serviço e o horário."],
  ["03", "Cuide do atendimento", "A agenda acompanha cada reserva em tempo real."]
];

export default function HomePage() {
  return (
    <main className="mx-auto min-h-screen max-w-7xl px-6">
      <header className="flex items-center justify-between border-b border-line py-6">
        <Link aria-label="Agendas, início" className="text-lg font-semibold tracking-tight" href="/">
          agendas<span className="text-accent">.</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm text-slate-300">
          <a className="hidden transition hover:text-white sm:block" href="#como-funciona">
            Como funciona
          </a>
          <Link className="transition hover:text-white" href="/entrar">
            Entrar
          </Link>
          <Link
            className="rounded-md border border-slate-600 px-4 py-2 text-white transition hover:border-accent hover:bg-accent/10"
            href="/entrar?cadastro=1"
          >
            Criar conta
          </Link>
        </nav>
      </header>

      <section className="grid min-h-[72vh] items-center gap-12 py-20 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="max-w-2xl">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Gestão e agendamento para barbearias
          </p>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-6xl">
            Menos tempo organizando.
            <span className="mt-2 block text-slate-400">Mais tempo atendendo.</span>
          </h1>
          <p className="mt-7 max-w-lg text-base leading-7 text-slate-400">
            Uma agenda online para a sua barbearia, com serviços, equipe e horários reunidos em uma
            experiência simples para você e seus clientes.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link
              className="rounded-md bg-accent px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              href="/entrar?cadastro=1"
            >
              Começar agora
            </Link>
            <a className="px-2 py-3 text-sm text-slate-300 transition hover:text-white" href="#como-funciona">
              Conhecer a plataforma <span aria-hidden="true">→</span>
            </a>
          </div>
          <p className="mt-8 text-xs text-slate-500">
            Um espaço de gestão independente para cada estabelecimento.
          </p>
        </div>

        <div aria-label="Prévia da agenda" className="rounded-xl border border-line bg-panel/90 p-5 shadow-2xl shadow-black/30 sm:p-7">
          <div className="flex items-center justify-between border-b border-line pb-5">
            <div>
              <p className="text-xs text-slate-500">AGENDA</p>
              <h2 className="mt-1 text-lg font-medium">Visão do dia</h2>
            </div>
            <span className="rounded-full border border-line px-3 py-1 text-xs text-slate-400">Hoje</span>
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["09:00", "Horário disponível"],
              ["10:30", "Horário disponível"],
              ["13:00", "Horário disponível"],
              ["15:30", "Horário disponível"]
            ].map(([time, label]) => (
              <div className="flex items-center gap-4 rounded-lg border border-line/80 px-4 py-4" key={time}>
                <span className="w-12 font-mono text-sm text-slate-400">{time}</span>
                <span className="h-2 w-2 rounded-full bg-accent" />
                <span className="text-sm text-slate-300">{label}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Prévia da interface. A disponibilidade real aparece após a configuração do estabelecimento.
          </p>
        </div>
      </section>

      <section className="border-t border-line py-14" id="como-funciona">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Comece com clareza</p>
            <h2 className="mt-2 text-2xl font-medium tracking-tight">Uma rotina mais organizada, do seu jeito.</h2>
          </div>
        </div>
        <div className="grid gap-8 pb-20 sm:grid-cols-3">
          {steps.map(([number, title, description]) => (
            <article className="border-t border-line pt-5" key={number}>
              <p className="font-mono text-xs text-accent">{number}</p>
              <h3 className="mt-4 text-base font-medium">{title}</h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-slate-400">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
