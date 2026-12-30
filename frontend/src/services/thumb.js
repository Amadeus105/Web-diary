// Оригиналы обложек бывают по 12 МБ, а на странице они шириной до 200 px. Просим у тех же сайтов уменьшенные.
export const thumb = (url) => {
  if (!url) return url;
  if (/^https:\/\/media\.rawg\.io\/media\/(?!resize\/|crop\/)/.test(url)) return url.replace("/media/", "/media/resize/420/-/");
  return url.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)(?:w500|w780|original)\//, "$1w342/");
};

/** Не нашлось уменьшенной: один раз пробуем оригинал, потом сдаёмся. */
export const thumbFallback = (url, onBroken) => (e) => {
  const img = e.currentTarget;
  if (thumb(url) !== url && !img.dataset.full) {
    img.dataset.full = "1";
    img.src = url;
  } else onBroken?.();
};
