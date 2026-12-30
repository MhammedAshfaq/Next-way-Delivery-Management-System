/** Helpers for checking the shape of API responses. */

export interface ListPage<Item> {
  items: Item[];
  page: number;
  pageSize: number;
  total: number;
}

export function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null;
}

/** Checks one page of a list, and each item with `parseItem`. */
export function parseListPage<Item>(
  data: unknown,
  parseItem: (item: unknown) => Item,
): ListPage<Item> {
  if (
    isRecord(data) &&
    Array.isArray(data.items) &&
    typeof data.page === 'number' &&
    typeof data.pageSize === 'number' &&
    typeof data.total === 'number'
  ) {
    const { items, page, pageSize, total } = data;
    return { items: items.map(parseItem), page, pageSize, total };
  }
  throw new Error('The API returned an unexpected list');
}
