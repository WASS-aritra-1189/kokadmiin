export function sortListPage<T>(
  items: T[],
  sort: string,
  text: (item: T) => string,
  value: (item: T) => number,
  date: (item: T) => string,
) {
  if (sort === "default") return items;
  return [...items].sort((a, b) => {
    if (sort === "name-asc" || sort === "name-desc")
      return text(a).localeCompare(text(b)) * (sort === "name-asc" ? 1 : -1);
    if (sort === "value-desc") return value(b) - value(a);
    return ((Date.parse(date(a)) || 0) - (Date.parse(date(b)) || 0)) * (sort === "oldest" ? 1 : -1);
  });
}
