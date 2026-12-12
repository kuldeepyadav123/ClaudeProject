export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

function toPositiveInt(raw: unknown): number | undefined {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return value > 0 ? value : undefined;
}

/** Parses page/pageSize query params. Invalid values fall back to defaults. */
export function parsePagination(rawPage: unknown, rawPageSize: unknown): Pagination {
  const page = toPositiveInt(rawPage) ?? 1;
  const pageSize = Math.min(toPositiveInt(rawPageSize) ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  return { page, pageSize, offset: (page - 1) * pageSize };
}
