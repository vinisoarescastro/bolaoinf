import type { ReactNode } from "react";
import { modoTeste } from "@/lib/mercadopago";
import Moldura from "./Moldura";
import "@fontsource-variable/geist";
import "./globals.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bolão do INF/UFG", robots: { index: false, follow: false } };
export const viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover" as const,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0d0d11" }],
};

export default async function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <Moldura>
          {modoTeste() && <p className="mensagem alerta"><strong>Modo de teste.</strong> Nenhum pagamento é real.</p>}
          {children}
        </Moldura>
      </body>
    </html>
  );
}
