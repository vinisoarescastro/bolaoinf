// Regras puras do bolão: valores e escolha dos jogos. Valores sempre em centavos.

// Tabela Mega-Sena da Caixa consultada em 25/12/2026.
export const TABELA: Record<number, { preco: number; maxCotas: number; cotaMin: number }> = {
  6: { preco: 600, maxCotas: 8, cotaMin: 700 },
  7: { preco: 4200, maxCotas: 50, cotaMin: 800 },
  8: { preco: 16800, maxCotas: 100, cotaMin: 800 },
  9: { preco: 50400, maxCotas: 100, cotaMin: 800 },
  10: { preco: 126000, maxCotas: 100, cotaMin: 1260 },
  11: { preco: 277200, maxCotas: 100, cotaMin: 2772 },
  12: { preco: 554400, maxCotas: 100, cotaMin: 5544 },
};

/** Um único bolão oficial, com um recibo por cota. */
export const MAX_COTAS = 100;
const BOLAO_MINIMO = 1800;
/** Abaixo disso, duas cotas não alcançam o valor mínimo de um bolão. */
export const COTA_MINIMA = BOLAO_MINIMO / 2;
/** Quanto a administração paga, no máximo, para alcançar uma combinação acima do arrecadado. */
export const COMPLEMENTO_MAXIMO = 1600;

export type Plano = { apostas: number; dezenas: number; valor: number; sobra: number; complemento: number };

/**
 * Maior combinação de jogos até o arrecadado mais o complemento: até 10 apostas com a mesma quantidade de números.
 * Em caso de empate no valor, prefere mais apostas. Null se não há como formar o bolão.
 */
export function planejar(cotas: number, cota: number): Plano | null {
  if (cotas < 2 || cotas > MAX_COTAS) return null;
  const arrecadado = cotas * cota;
  let melhor: Plano | null = null;
  for (const [d, t] of Object.entries(TABELA)) {
    for (let apostas = 1; apostas <= 10; apostas++) {
      const valor = apostas * t.preco;
      if (valor > arrecadado + COMPLEMENTO_MAXIMO || valor < BOLAO_MINIMO || cotas > t.maxCotas || valor < cotas * t.cotaMin) continue;
      if (!melhor || valor > melhor.valor || (valor === melhor.valor && apostas > melhor.apostas))
        melhor = { apostas, dezenas: Number(d), valor, sobra: Math.max(arrecadado - valor, 0), complemento: Math.max(valor - arrecadado, 0) };
    }
  }
  return melhor;
}

export function precos(cota: number, admBps: number, pixBps: number) {
  const adm = Math.round((cota * admBps) / 10000);
  const pix = Math.round((cota * pixBps) / 10000);
  return { cota, adm, pix, total: cota + adm + pix };
}

/** Quantas vezes o bolão tem mais combinações que uma aposta simples (R$ 6, uma combinação). */
export const vezesMaisChances = (plano: Plano | null) => (plano ? Math.round(plano.valor / TABELA[6].preco) : 0);

export function lerApostas(texto: string, qtd: number, dezenas: number): number[][] {
  const linhas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  if (linhas.length !== qtd) throw new Error(`Informe exatamente ${qtd} aposta(s), uma por linha.`);
  return linhas.map((l, i) => {
    const n = l.split(/[^0-9]+/).filter(Boolean).map(Number);
    if (n.length !== dezenas || new Set(n).size !== dezenas || n.some((x) => x < 1 || x > 60))
      throw new Error(`Linha ${i + 1}: informe ${dezenas} números diferentes entre 1 e 60.`);
    return n.sort((a, b) => a - b);
  });
}

function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Quantas senas, quinas e quadras uma aposta com várias dezenas produz. */
export function premiosDaAposta(numeros: number[], sorteados: number[]) {
  const acertos = numeros.filter((n) => sorteados.includes(n)).length;
  const erros = numeros.length - acertos;
  return {
    acertos,
    sena: comb(acertos, 6),
    quina: comb(acertos, 5) * comb(erros, 1),
    quadra: comb(acertos, 4) * comb(erros, 2),
  };
}
