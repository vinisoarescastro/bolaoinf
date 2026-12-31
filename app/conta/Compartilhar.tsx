"use client";
import { useState } from "react";

/** Abre o compartilhamento do celular (WhatsApp etc.); sem ele, copia o texto. */
export default function Compartilhar({ texto }: { texto: string }) {
  const [aviso, setAviso] = useState("");

  async function compartilhar() {
    setAviso("");
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setAviso("Jogos copiados.");
      }
    } catch (e) {
      // Fechar a janela de compartilhar não é erro.
      if ((e as Error).name !== "AbortError") setAviso("Não foi possível compartilhar.");
    }
  }

  return (
    <>
      <button type="button" className="secundario bloco" onClick={compartilhar}>Compartilhar jogos</button>
      {aviso && <p className="suave" role="status">{aviso}</p>}
    </>
  );
}
