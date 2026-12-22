import { describe, expect, it } from 'vitest';
import { paginated, toPaginationOptions } from './pagination.js';

describe('pagination helpers', () => {
  it('creates Prisma skip and take options with safe defaults', () => {
    expect(toPaginationOptions()).toEqual({
      page: 1,
      limit: 20,
      skip: 0,
      take: 20,
    });
    expect(toPaginationOptions({ page: 3, limit: 50 })).toEqual({
      page: 3,
      limit: 50,
      skip: 100,
      take: 50,
    });
  });

  it('caps the limit and builds the API list envelope', () => {
    const options = toPaginationOptions({ page: 0, limit: 500 });

    expect(options).toMatchObject({ page: 1, limit: 100 });
    expect(paginated(['one'], 1, options)).toEqual({
      items: ['one'],
      page: 1,
      limit: 100,
      total: 1,
    });
  });
});
