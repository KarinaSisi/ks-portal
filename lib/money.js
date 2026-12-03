export function money(n, currency = 'USD') {
  const v = Math.round(Number(n) || 0).toLocaleString('uk-UA').replace(/ /g, ' ');
  return currency === 'UAH' ? `${v} ₴` : `${v} $`;
}
