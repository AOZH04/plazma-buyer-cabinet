// Деньги хранятся в копейках (целые числа), чтобы не было ошибок округления.
const rub = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatMoney(kopecks) {
  if (kopecks === null || kopecks === undefined) return '—';
  return rub.format(kopecks / 100);
}

export function formatQty(q, unit) {
  return `${new Intl.NumberFormat('ru-RU').format(q)} ${unit}`;
}

// «1 позиция», «2 позиции», «5 позиций»
export function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
