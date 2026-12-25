"use client";
import { useEffect, useState } from "react";

/** Contagem regressiva, segundo a segundo, até o prazo de pagamento. */
export default function Contagem({ prazo }: { prazo: number }) {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    setAgora(Date.now());
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // Antes de o relógio do navegador responder, os blocos já ocupam o lugar para a página não pular.
  const s = agora === null ? null : Math.max(Math.floor((prazo - agora) / 1000), 0);
  if (s === 0) return null;
  const dias = s === null ? null : Math.floor(s / 86400);
  const partes: [number | null, string][] = [
    [dias, dias === 1 ? "dia" : "dias"],
    [s === null ? null : Math.floor((s % 86400) / 3600), "horas"],
    [s === null ? null : Math.floor((s % 3600) / 60), "min"],
    [s === null ? null : s % 60, "seg"],
  ];
  return (
    <div className="contagem">
      <p>A participação encerra em</p>
      <ul>
        {partes.filter(([n, nome]) => !(n === 0 && nome === "dias")).map(([n, nome]) => (
          <li key={nome.startsWith("dia") ? "dias" : nome}><strong>{n === null ? "--" : String(n).padStart(2, "0")}</strong> <span>{nome}</span></li>
        ))}
      </ul>
    </div>
  );
}
