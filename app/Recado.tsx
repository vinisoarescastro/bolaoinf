export type Busca = Promise<{ erro?: string; ok?: string }>;

export default async function Recado({ busca }: { busca: Busca }) {
  const { erro, ok } = await busca;
  if (erro) return <p className="mensagem erro" role="alert">{erro}</p>;
  return ok ? <p className="mensagem ok" role="status">{ok}</p> : null;
}
