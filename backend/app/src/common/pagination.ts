export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export interface PaginationInput {
  page?: number;
  limit?: number;
}

export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export function toPaginationOptions(
  input: PaginationInput = {},
): PaginationOptions {
  const page = Math.max(DEFAULT_PAGE, input.page ?? DEFAULT_PAGE);
  const limit = Math.min(MAX_LIMIT, Math.max(1, input.limit ?? DEFAULT_LIMIT));

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}

export function paginated<T>(
  data: T[],
  total: number,
  options: Pick<PaginationOptions, 'page' | 'limit'>,
): PaginatedResponse<T> {
  return {
    items: data,
    page: options.page,
    limit: options.limit,
    total,
  };
}
