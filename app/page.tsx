import Link from "next/link";
import { aceitaPagamento, bolao, disponiveis, precosDe, totais } from "@/lib/bolao";
import { brl, quando } from "@/lib/formato";
import { exibir, lerInfo } from "@/lib/info";
import { MAX_COTAS, planejar, vezesMaisChances } from "@/lib/regras";
import Contagem from "./Contagem";

// Poucas vendas desanimam: as cotas restantes só aparecem depois desta quantidade de cotas pagas.
const MOSTRAR_RESTANTES_A_PARTIR_DE = 30;

export default function Inicio() {
  const b = bolao();
  const aberto = aceitaPagamento(b);
  const livres = disponiveis();
  const vendidas = totais().cotas;
  const info = lerInfo();
  const premio = exibir(info, "PREMIO_ESTIMADO");
  // Referente ao bolão completo, por isso o texto diz "até".
  const vezes = vezesMaisChances(planejar(MAX_COTAS, b.cota));
  const recibos = [exibir(info, "RECIBOS_PERIODO"), exibir(info, "RECIBOS_LOCAL")].filter(Boolean).join(", ");
  const datas = [
    ["Pagamento até", quando(b.prazo)],
    ["Lista e jogos", exibir(info, "DATA_LISTA")],
    ["Registro das apostas", exibir(info, "DATA_APOSTAS")],
    ["Fotos dos jogos", exibir(info, "DATA_COMPROVANTES")],
    ["Entrega dos recibos, se houver prêmio", recibos],
  ];
  return (
    <div className="inicio pilha">
      <section className="destaque">
        <picture>
          <source srcSet="/logo-mega-virada-inf-escuro.png" media="(prefers-color-scheme: dark)" />
          <img className="logo" src="/logo-mega-virada-inf.png" width={248} height={73} alt="Mega da Virada e Instituto de Informática" />
        </picture>
        <div>
          <p className="instituto">{b.titulo} · INF/UFG</p>
          <h1>{aberto ? "E se o INF ganhar e você ficar de fora?" : "E se o INF ficar milionário?"}</h1>
        </div>
        {premio && <p className="premio"><span>Prêmio estimado</span>{premio}</p>}
        {vezes > 0 && <p className="chances">No bolão, até <strong>{vezes}x mais chances</strong> que numa aposta simples.</p>}
        {aberto && livres > 0 ? (
          <div className="chamada">
            <Link href="/comprar" className="botao cta contorno bloco">Quero minha cota · {brl(precosDe(b).total)}</Link>
            <p className="ajuda">Pagamento por Pix · Recibo da lotérica no seu nome</p>
            {vendidas >= MOSTRAR_RESTANTES_A_PARTIR_DE && <p className="restantes">{livres === 1 ? "Resta só 1 cota" : `Restam ${livres} cotas`}</p>}
          </div>
        ) : aberto ? (
          <p className="mensagem alerta">Todas as cotas estão reservadas.</p>
        ) : (
          <p className="mensagem alerta">{b.status === "rascunho" ? "As participações ainda não abriram." : "Participações encerradas."}</p>
        )}
        {aberto && <Contagem prazo={b.prazo} />}
      </section>

      <div className="detalhes">
        <details className="sutil">
          <summary>Como funciona</summary>
          <ol className="passos">
            <li><b>Pague por Pix</b>Escolha as cotas e informe seus dados. Sem senha: CPF e data de nascimento.</li>
            <li><b>Apostamos juntos</b>O total arrecadado define os jogos de um único bolão.</li>
            <li><b>Veja seu recibo</b>O original fica guardado e a foto com seu nome aparece na sua área.</li>
          </ol>
          {premio && <p className="ajuda">O prêmio é dividido entre os ganhadores do concurso e, no bolão, entre as cotas.</p>}
        </details>
        <details className="sutil">
          <summary>Datas</summary>
          <dl className="valores datas">
            {datas.map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor || "a definir"}</dd></div>)}
          </dl>
        </details>
      </div>
    </div>
  );
}
