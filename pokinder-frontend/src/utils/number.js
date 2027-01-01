export function formatNumber(value, locale) {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatPercentage(current, total, locale) {
  const ratio = current === 0 ? 0 : current / total;

  return new Intl.NumberFormat(locale, {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(ratio);
}
