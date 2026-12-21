/** Reduz a foto no próprio celular antes de enviar (economiza internet e espaço) e sempre gera JPG. */
export async function comprimir(arquivo: File, lado = 1400, qualidade = 0.82): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(arquivo.type) && !/\.(jpe?g|png|webp|heic)$/i.test(arquivo.name)) {
    throw new Error('mime type not supported');
  }
  const bitmap = await createImageBitmap(arquivo).catch(() => null);
  if (!bitmap) throw new Error('mime type not supported');
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala), h = Math.round(bitmap.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('mime type not supported');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', qualidade));
  if (!blob) throw new Error('mime type not supported');
  if (blob.size > 3 * 1024 * 1024) throw new Error('Payload too large');
  return blob;
}

/** Logo: quadrada no máximo 512px, em PNG para manter o fundo transparente. */
export async function comprimirLogo(arquivo: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/i.test(arquivo.type) && !/\.(jpe?g|png|webp)$/i.test(arquivo.name)) throw new Error('mime type not supported');
  const bitmap = await createImageBitmap(arquivo).catch(() => null);
  if (!bitmap) throw new Error('mime type not supported');
  const escala = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * escala)), h = Math.max(1, Math.round(bitmap.height * escala));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('mime type not supported');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
  if (!blob) throw new Error('mime type not supported');
  if (blob.size > 3 * 1024 * 1024) throw new Error('Payload too large');
  return blob;
}
