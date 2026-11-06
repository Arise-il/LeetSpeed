import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppException } from '../execptions/app.exception.js';
import { Prisma } from '../generated/prisma/client.js';

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const prismaCode = this.prismaCode(exception);

    if (prismaCode === 'P2002') {
      response
        .status(HttpStatus.CONFLICT)
        .json(
          this.error('CONFLICT', 'A record with this value already exists.'),
        );
      return;
    }

    if (prismaCode === 'P2025') {
      response
        .status(HttpStatus.NOT_FOUND)
        .json(this.error('NOT_FOUND', 'The requested record was not found.'));
      return;
    }

    if (exception instanceof AppException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      response
        .status(status)
        .json(
          this.error(
            this.codeForStatus(status),
            this.message(exceptionResponse),
          ),
        );
      return;
    }

    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json(
        this.error('INTERNAL_SERVER_ERROR', 'An unexpected error occurred.'),
      );
  }

  private error(code: string, message: string) {
    return { error: { code, message } };
  }

  private prismaCode(exception: unknown): string | undefined {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return exception.code;
    }
    return undefined;
  }

  private message(exceptionResponse: string | object): string {
    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
    ) {
      const message = exceptionResponse.message;

      if (Array.isArray(message)) {
        return message.join(', ');
      }

      if (typeof message === 'string') {
        return message;
      }
    }

    return 'Request failed.';
  }

  private codeForStatus(status: number): string {
    if (status === HttpStatus.BAD_REQUEST) return 'BAD_REQUEST';
    if (status === HttpStatus.UNAUTHORIZED) return 'UNAUTHENTICATED';
    if (status === HttpStatus.NOT_FOUND) return 'NOT_FOUND';
    if (status === HttpStatus.CONFLICT) return 'CONFLICT';
    if (status === HttpStatus.FORBIDDEN) return 'FORBIDDEN';
    return 'HTTP_ERROR';
  }
}
