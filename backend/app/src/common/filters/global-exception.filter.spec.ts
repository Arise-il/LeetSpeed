import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../app.exception.js';
import { CatchEverythingFilter } from './global-exception.filter.js';

describe('CatchEverythingFilter', () => {
  let filter: CatchEverythingFilter;

  const createHost = () => {
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    const host = {
      getType: () => 'http',
      switchToHttp: () => ({
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;

    return { host, response };
  };

  beforeEach(() => {
    filter = new CatchEverythingFilter();
  });

  it('should handle AppException', () => {
    const { host, response } = createHost();
    const exception = new AppException(
      HttpStatus.CONFLICT,
      'CONFLICT',
      'A record already exists.',
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'CONFLICT',
        message: 'A record already exists.',
      },
    });
  });

  it('preserves the VALIDATION_ERROR envelope at HTTP 400', () => {
    const { host, response } = createHost();
    const exception = new AppException(
      HttpStatus.BAD_REQUEST,
      'VALIDATION_ERROR',
      'limit must not be greater than 100',
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'limit must not be greater than 100',
      },
    });
  });

  it('should handle unknown exceptions', () => {
    const { host, response } = createHost();

    filter.catch(new Error('Unexpected error'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
  });

  it('should handle standard HTTP exceptions', () => {
    const { host, response } = createHost();
    const exception = new HttpException(
      'Invalid request',
      HttpStatus.BAD_REQUEST,
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid request',
      },
    });
  });

  it('maps payload-too-large exceptions to the upload error code', () => {
    const { host, response } = createHost();
    const exception = new HttpException(
      'File too large',
      HttpStatus.PAYLOAD_TOO_LARGE,
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(413);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'File too large',
      },
    });
  });

  it('should handle Prisma P2002', () => {
    const { host, response } = createHost();
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'CONFLICT',
        message: 'A record with this value already exists.',
      },
    });
  });

  it('should handle Prisma P2025', () => {
    const { host, response } = createHost();
    const exception = new Prisma.PrismaClientKnownRequestError(
      'Record not found',
      {
        code: 'P2025',
        clientVersion: 'test',
      },
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested record was not found.',
      },
    });
  });
});
