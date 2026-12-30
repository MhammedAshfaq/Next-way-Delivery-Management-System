import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { ERROR_MESSAGES } from '../common/constants/messages.constants';

@Injectable()
export class MailerService {
  private readonly transporter?: Transporter;
  private readonly from?: string;
  private readonly resetUrl?: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    const port = config.get<string>('SMTP_PORT');
    this.from = config.get<string>('SMTP_FROM');
    this.resetUrl = config.get<string>('PASSWORD_RESET_URL');

    if (host && port) {
      const user = config.get<string>('SMTP_USER');
      const password = config.get<string>('SMTP_PASSWORD');
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(port),
        secure: Number(port) === 465,
        requireTLS: Number(port) !== 465,
        ...(user && password ? { auth: { user, pass: password } } : {}),
        tls: { minVersion: 'TLSv1.2' },
      });
    }
  }

  isConfigured(): boolean {
    return Boolean(this.transporter && this.from && this.resetUrl);
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    if (!this.transporter || !this.from || !this.resetUrl) {
      throw new ServiceUnavailableException(ERROR_MESSAGES.AUTH.RESET_EMAIL_NOT_CONFIGURED);
    }
    const separator = this.resetUrl.includes('?') ? '&' : '?';
    const link = `${this.resetUrl}${separator}token=${encodeURIComponent(token)}`;
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: 'Reset your NEXTWAY password',
      text: `Use this link to reset your NEXTWAY password. It expires in 60 minutes.\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
    });
  }
}
