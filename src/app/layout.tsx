import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agendas — gestão para barbearias",
  description: "Agendamento e gestão para barbearias independentes."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
