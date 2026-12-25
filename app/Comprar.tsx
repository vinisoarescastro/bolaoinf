"use client";
import { useEffect, useRef, useState } from "react";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const PACOTES = [1, 2, 5, 10];

/** Escolha da quantidade: pacotes prontos e um ajuste fino, mostrando a parte do prêmio que cada escolha garante. */
export default function Comprar({ unitario, maximo }: { unitario: number; maximo: number }) {
  const [qtd, setQtd] = useState(Math.min(2, maximo));
  const [foraDaTela, setForaDaTela] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const preco = (n: number) => moeda.format((n * unitario) / 100);
  const escolher = (n: number) => setQtd(Math.min(Math.max(n, 1), maximo));

  // No celular, mostra um botão no rodapé quando o principal sai da tela.
  useEffect(() => {
    const alvo = botao.current;
    if (!alvo) return;
    const obs = new IntersectionObserver(([e]) => setForaDaTela(!e.isIntersecting));
    obs.observe(alvo);
    return () => obs.disconnect();
  }, []);

  return (
    <form action="/comprar" className="campos">
      <div className="pacotes" role="group" aria-label="Quantidade de cotas">
        {PACOTES.filter((n) => n <= maximo).map((n) => (
          <button type="button" key={n} aria-pressed={qtd === n} className="pacote" onClick={() => escolher(n)}>
            <strong>{n} {n === 1 ? "cota" : "cotas"}</strong>
            <span>{preco(n)}</span>
          </button>
        ))}
      </div>
      <div className="ajuste">
        <button type="button" className="secundario" aria-label="Menos uma cota" disabled={qtd <= 1} onClick={() => escolher(qtd - 1)}>−</button>
        <p aria-live="polite"><strong>{qtd}</strong> {qtd === 1 ? "cota" : "cotas"}</p>
        <button type="button" className="secundario" aria-label="Mais uma cota" disabled={qtd >= maximo} onClick={() => escolher(qtd + 1)}>+</button>
      </div>
      {/* Há no máximo 100 cotas e o prêmio é dividido entre elas: cada uma vale ao menos 1%. */}
      <p className="fatia">Sua parte: <strong>pelo menos {qtd}%</strong> do prêmio do bolão</p>
      <input type="hidden" name="qtd" value={qtd} />
      <button ref={botao} className="grande bloco">Continuar · {preco(qtd)}</button>
      {foraDaTela && (
        <div className="barra-compra"><button className="grande bloco">Continuar · {preco(qtd)}</button></div>
      )}
    </form>
  );
}
