"use client";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Botão de envio: fica desabilitado e avisa enquanto a ação roda. */
export default function Botao({ children, className, esperando = "Aguarde..." }: { children: ReactNode; className?: string; esperando?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? esperando : children}
    </button>
  );
}
