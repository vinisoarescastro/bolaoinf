"use client";
import { useRef, useState, type MouseEvent, type TouchEvent } from "react";

export type Foto = { url: string; pdf: boolean; nome: string };

/** Miniaturas que se ampliam por cima da própria página. PDF abre em outra aba: o celular não o mostra aqui dentro. */
export default function Galeria({ fotos }: { fotos: Foto[] }) {
  const imagens = fotos.filter((f) => !f.pdf);
  const [atual, setAtual] = useState(0);
  const [zoom, setZoom] = useState(false);
  const janela = useRef<HTMLDialogElement>(null);
  const toque = useRef(0);
  const foto = imagens[atual];

  function abrir(f: Foto) {
    setAtual(imagens.indexOf(f));
    setZoom(false);
    janela.current?.showModal();
  }
  function passar(passo: number) {
    setAtual((i) => (i + passo + imagens.length) % imagens.length);
    setZoom(false);
  }
  const fora = (e: MouseEvent) => { if (e.target === e.currentTarget) janela.current?.close(); };
  const arrastou = (e: TouchEvent) => {
    const distancia = e.changedTouches[0].clientX - toque.current;
    if (!zoom && imagens.length > 1 && Math.abs(distancia) > 60) passar(distancia < 0 ? 1 : -1);
  };

  return (
    <>
      <ul className="miniaturas">
        {fotos.map((f) => (
          <li key={f.url}>
            {f.pdf ? (
              <a className="miniatura" href={f.url} target="_blank"><span className="pdf">PDF</span><span>{f.nome}</span></a>
            ) : (
              <button type="button" className="miniatura" onClick={() => abrir(f)} aria-label={`Ampliar ${f.nome}`}>
                <img src={f.url} alt="" loading="lazy" />
                <span>{f.nome}</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      <dialog ref={janela} className="ampliada" aria-label="Foto ampliada">
        {foto && (
          <>
            <div className="ampliada-barra">
              <span>{foto.nome}</span>
              <button type="button" className="secundario pequeno" onClick={() => janela.current?.close()}>Fechar</button>
            </div>
            <div className={`ampliada-area${zoom ? " zoom" : ""}`} onClick={fora}
              onTouchStart={(e) => { toque.current = e.touches[0].clientX; }} onTouchEnd={arrastou}>
              <img src={foto.url} alt={foto.nome} onClick={() => setZoom(!zoom)} />
            </div>
            <div className="ampliada-barra">
              {imagens.length > 1 && <button type="button" className="secundario pequeno" onClick={() => passar(-1)}>Anterior</button>}
              <span className="ampliada-dica">{zoom ? "Toque para reduzir" : "Toque para aproximar"}</span>
              {imagens.length > 1 && <button type="button" className="secundario pequeno" onClick={() => passar(1)}>Próxima</button>}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
