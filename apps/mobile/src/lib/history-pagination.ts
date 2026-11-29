export type PagedItems<T> = { content: T[]; totalElements: number; totalPages: number };

/** Fetch only the requested history window, respecting the API's page-size ceiling. */
export async function fetchHistoryWindow<T>(fetchPage: (page: number, size: number) => Promise<PagedItems<T>>, limit: number): Promise<PagedItems<T>> {
  const firstSize = Math.min(50, Math.max(1, limit));
  const first = await fetchPage(0, firstSize);
  const content = [...first.content];
  const pages = Math.ceil(limit / 50);
  for (let page = 1; page < pages && content.length < limit; page += 1) {
    const next = await fetchPage(page, 50);
    content.push(...next.content);
  }
  return { ...first, content: content.slice(0, limit) };
}
