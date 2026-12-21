import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    this.from = config.getOrThrow<string>('SMTP_FROM');

    const username = config.get<string>('SMTP_USER');
    const password = config.get<string>('SMTP_PASSWORD');

    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: config.getOrThrow<number>('SMTP_PORT'),
      secure: config.getOrThrow<boolean>('SMTP_SECURE'),
      requireTLS: config.getOrThrow<boolean>('SMTP_REQUIRE_TLS'),
      ignoreTLS: config.get<boolean>('SMTP_LOCAL_SINK'),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 30000,

      ...(username && password
        ? {
            auth: {
              user: username,
              pass: password,
            },
          }
        : {}),
    });
  }

  async sendMail(to: string, subject: string, text: string): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
    });
  }

  async verifyConnection(): Promise<void> {
    await this.transporter.verify();
  }
}
