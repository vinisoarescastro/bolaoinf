"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Pix({ codigo, qr, imagem }: { codigo: string; qr: string; imagem: string }) {
  const router = useRouter();
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const t = setInterval(async () => {
      const r = await fetch(`/api/pedidos/${codigo}`, { cache: "no-store" }).catch(() => null);
      if (r?.ok && (await r.json()).status !== "pendente") router.refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [codigo, router]);

  return (
    <>
      {imagem && <img className="qr" src={`data:image/png;base64,${imagem}`} alt="QR Code do Pix" />}
      <label>Pix copia e cola<textarea readOnly rows={3} value={qr} onFocus={(e) => e.target.select()} /></label>
      <button type="button" className="bloco" onClick={() => navigator.clipboard.writeText(qr).then(() => setCopiado(true))}>
        {copiado ? "Código copiado" : "Copiar código"}
      </button>
    </>
  );
}
