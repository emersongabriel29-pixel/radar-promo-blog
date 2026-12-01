export function parseBrazilianPrice(raw: string): number | null {
  const value = raw.trim();
  if (!value || !/^(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[,.]\d{1,2})?)$/.test(value)) return null;
  const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(value) ? value.replace(/\./g, '') : value;
  const number = Number(normalized);
  return Number.isFinite(number) && number > 0 && number <= 1_000_000 ? number : null;
}
