const LADO_MAXIMO = 3000; // vários recibos aparecem na mesma foto

/** Reduz a foto no próprio celular, para subir rápido e caber no limite. PDF e imagem que não abrir vão como estão. */
export async function reduzir(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/")) return arquivo;
  try {
    const img = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.round(img.width * escala);
    tela.height = Math.round(img.height * escala);
    tela.getContext("2d")!.drawImage(img, 0, 0, tela.width, tela.height);
    img.close();
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.85));
    return blob ? new File([blob], "recibo.jpg", { type: "image/jpeg" }) : arquivo;
  } catch {
    return arquivo;
  }
}
