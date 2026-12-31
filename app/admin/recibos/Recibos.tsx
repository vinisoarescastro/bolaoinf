"use client";
import { useEffect, useMemo, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { apagarFotoRecibo, salvarFotosRecibo } from "../../actions";
import Botao from "../../Botao";
import { reduzir } from "./reduzir";

export type Pessoa = { id: number; nome: string; cpf: string; recibos: number; fotos: { id: number; pdf: boolean }[] };

/** Uma foto da frente e uma do verso, com todos os recibos da pessoa juntos. */
const faltam = (p: Pessoa) => Math.max(2 - p.fotos.length, 0);
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default function Recibos({ pessoas }: { pessoas: Pessoa[] }) {
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [puladas, setPuladas] = useState<number[]>([]);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"pendentes" | "prontos">("pendentes");
  const [aviso, setAviso] = useState("");

  const pendentes = pessoas.filter(faltam);
  const prontos = pessoas.length - pendentes.length;
  const atual = pessoas.find((p) => p.id === escolhida) ?? pendentes.find((p) => !puladas.includes(p.id)) ?? pendentes[0];

  const lista = busca
    ? pessoas.filter((p) => semAcento(p.nome).includes(semAcento(busca)))
    : pessoas.filter((p) => (filtro === "pendentes" ? faltam(p) : !faltam(p)));

  function abrir(id: number) {
    setEscolhida(id);
    setBusca("");
    setAviso("");
    window.scrollTo({ top: 0 });
  }

  function salvo(p: Pessoa, enviadas: number) {
    const completo = enviadas >= faltam(p);
    // Quem ainda tem foto faltando continua na tela.
    setEscolhida(completo ? null : p.id);
    setAviso(completo ? `Salvo: ${p.nome}.` : `Salvo. Ainda falta(m) ${faltam(p) - enviadas} foto(s) de ${p.nome}.`);
    window.scrollTo({ top: 0 });
  }

  function pular(id: number) {
    const resto = pendentes.filter((p) => p.id !== id && !puladas.includes(p.id));
    // Acabando a volta, os pulados voltam para a fila.
    setPuladas(resto.length ? [...puladas, id] : [id]);
    setEscolhida(null);
    setAviso("");
  }

  return (
    <div className="pilha recibos">
      <div>
        <p className="suave">{prontos} de {pessoas.length} pessoa(s) com todas as fotos</p>
        <progress value={prontos} max={pessoas.length} aria-label="Pessoas com todas as fotos" />
      </div>

      {aviso && <p className="mensagem ok" role="status">{aviso}</p>}

      {atual ? (
        <Captura key={`${atual.id}-${atual.fotos.length}`} pessoa={atual} aoSalvar={(n) => salvo(atual, n)}
          aoPular={pendentes.some((p) => p.id !== atual.id) ? () => pular(atual.id) : undefined} />
      ) : (
        <p className="painel mensagem ok">Todas as pessoas já têm frente e verso.</p>
      )}

      <section className="painel pilha">
        <label>Buscar por nome
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        {!busca && (
          <div className="duas-opcoes">
            {(["pendentes", "prontos"] as const).map((f) => (
              <button type="button" key={f} className={`pequeno${filtro === f ? "" : " secundario"}`} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
                {f === "pendentes" ? `Pendentes (${pendentes.length})` : `Prontos (${prontos})`}
              </button>
            ))}
          </div>
        )}
        <ul className="lista">
          {lista.map((p) => (
            <li key={p.id}>
              <button type="button" className="secundario pessoa" onClick={() => abrir(p.id)}>
                <span>{p.nome}</span>
                <span className="suave">{faltam(p) ? `faltam ${faltam(p)}` : "pronto"}</span>
              </button>
            </li>
          ))}
        </ul>
        {!lista.length && <p className="suave">Ninguém aqui.</p>}
      </section>
    </div>
  );
}

const LADOS = ["Verso", "Frente"];
const TIPOS = "image/jpeg,image/png,application/pdf";

function Captura({ pessoa, aoSalvar, aoPular }: { pessoa: Pessoa; aoSalvar: (enviadas: number) => void; aoPular?: () => void }) {
  const [arquivos, setArquivos] = useState<(File | null)[]>([null, null]);
  const [conferido, setConferido] = useState(false);
  const [preparando, setPreparando] = useState(0);
  const [erro, setErro] = useState("");
  const [enviando, transicao] = useTransition();
  const selecionados = arquivos.filter((a): a is File => !!a);

  async function escolher(e: ChangeEvent<HTMLInputElement>, posicao?: number) {
    const escolhidos = Array.from(e.target.files ?? []);
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    if (!escolhidos.length) return;
    setErro("");
    setPreparando((n) => n + 1);
    const menores = await Promise.all(escolhidos.map(reduzir));
    // Uma foto nova pede nova conferência.
    setConferido(false);
    setArquivos((antes) => (posicao === undefined ? menores : antes.map((a, i) => (i === posicao ? menores[0] : a))));
    setPreparando((n) => n - 1);
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    const f = new FormData();
    f.set("usuario", String(pessoa.id));
    if (conferido) f.set("ocultado", "on");
    selecionados.forEach((a) => f.append("fotos", a));
    setErro("");
    transicao(async () => {
      try {
        const r = await salvarFotosRecibo(f);
        if (r.erro) setErro(r.erro);
        else aoSalvar(selecionados.length);
      } catch {
        setErro("Não foi possível enviar. Confira a conexão e tente de novo.");
      }
    });
  }

  return (
    <section className="painel pilha">
      <div>
        <p className="titular">{pessoa.nome}</p>
        <p className="titular num">{pessoa.cpf}</p>
        <p className="suave">{pessoa.recibos} recibo(s), {faltam(pessoa) ? `faltam ${faltam(pessoa)} foto(s)` : "todas as fotos enviadas"}</p>
      </div>

      <form onSubmit={salvar} className="campos">
        {pessoa.recibos > 1 && <p className="mensagem alerta">Junte os <strong>{pessoa.recibos} recibos</strong> na mesma foto: todos os versos e depois todas as frentes.</p>}
        <div className="duas-opcoes">
          {LADOS.map((lado, i) => (
            <label key={lado} className="captura">
              <input type="file" className="sr" accept="image/*" capture="environment" onChange={(e) => escolher(e, i)} />
              {arquivos[i] ? <Previa arquivo={arquivos[i]} /> : <span className="camera" aria-hidden="true">📷</span>}
              <span>{arquivos[i] ? `Refazer ${lado.toLowerCase()}` : lado}</span>
            </label>
          ))}
        </div>
        <label className="galeria">
          <input type="file" className="sr" accept={TIPOS} multiple onChange={(e) => escolher(e)} />
          Escolher da galeria ou PDF
        </label>
        {selecionados.length > 2 && <p className="suave">{selecionados.length} arquivos selecionados.</p>}
        <label className="marcar">
          <input type="checkbox" checked={conferido} onChange={(e) => setConferido(e.target.checked)} />
          <span>Cobri os códigos e conferi que o nome é {pessoa.nome}</span>
        </label>
        {erro && <p className="mensagem erro" role="alert">{erro}</p>}
        <button type="submit" className="grande bloco" aria-busy={enviando} disabled={enviando || preparando > 0 || !selecionados.length || !conferido}>
          {enviando ? "Enviando..." : preparando ? "Preparando foto..." : "Salvar"}
        </button>
        {aoPular && <button type="button" className="secundario pequeno" onClick={aoPular} disabled={enviando}>Pular por enquanto</button>}
      </form>

      {pessoa.fotos.length > 0 && (
        <ul className="enviadas">
          {pessoa.fotos.map((f, i) => (
            <li key={f.id}>
              <a href={`/api/recibos/${f.id}`} target="_blank">
                {f.pdf ? <span className="pdf">PDF</span> : <img src={`/api/recibos/${f.id}`} alt={`Foto ${i + 1}`} />}
              </a>
              <form action={apagarFotoRecibo} onSubmit={(e) => { if (!confirm(`Apagar a foto ${i + 1} de ${pessoa.nome}?`)) e.preventDefault(); }}>
                <input type="hidden" name="id" value={f.id} />
                <Botao className="secundario pequeno">Apagar</Botao>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Previa({ arquivo }: { arquivo: File }) {
  const url = useMemo(() => URL.createObjectURL(arquivo), [arquivo]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return arquivo.type === "application/pdf" ? <span className="pdf">PDF</span> : <img src={url} alt="Prévia" />;
}
