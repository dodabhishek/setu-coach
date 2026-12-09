export function filterCatalog<T extends { status: string }>(
  items: T[],
  query: string,
  status: string,
  text: (item: T) => string,
) {
  const search = query.trim().toLocaleLowerCase();
  return items.filter(
    (item) =>
      (status === "ALL" || item.status === status) &&
      (!search || text(item).toLocaleLowerCase().includes(search)),
  );
}
