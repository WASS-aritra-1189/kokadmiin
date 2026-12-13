/** CSV readers can execute text beginning with formula/control prefixes. */
export function safeCsvCell(value: unknown): string | number | boolean {
  if (typeof value === "number") return Number.isFinite(value) ? value : "";
  if (typeof value === "boolean") return value;
  const text = value == null ? "-" : String(value);
  let first = 0;
  while (first < text.length && (text.charCodeAt(first) <= 31 || /\s/.test(text[first]))) first++;
  return "=+@-".includes(text[first] || " ") || /^[\t\r\n]/.test(text) ? `'${text}` : text;
}
