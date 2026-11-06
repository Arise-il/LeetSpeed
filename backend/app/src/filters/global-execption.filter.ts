import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class CatchEverythingFilter implements ExceptionFilter {
  constructor() { }

  catch(exception: unknown, host: ArgumentsHost): void {

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = exception instanceof HttpException
      ? exception.getResponse()
      : 'Internal servr error';
    const message = typeof exceptionResponse === 'string'
      ? exceptionResponse
      : exceptionResponse.message;

    response
      .status(status)
      .json({
        error:
        {
          code: status,
          message: message,
        },
        statusCode: status,
      });
  }
}
