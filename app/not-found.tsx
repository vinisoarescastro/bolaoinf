import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="painel estreito">
      <h2>Página não encontrada</h2>
      <p className="suave">O endereço não existe ou não pertence à sua conta.</p>
      <p style={{ marginTop: 16 }}><Link className="botao" href="/">Ir para o início</Link></p>
    </div>
  );
}
