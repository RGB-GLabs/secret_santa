import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import {
  buildNotificationEmail,
  buildPasswordResetEmail,
  buildVerificationEmail,
} from "../utils/email-templates.js";

const EMAIL_LOGO_PATH = "/email-logo.png";

function resolveEmailLogoUrl(): string {
  return `${env.APP_URL.replace(/\/+$/, "")}${EMAIL_LOGO_PATH}`;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  template: "email_verification" | "password_reset" | "notification";
}

export interface EmailDeliveryResult {
  delivered: boolean;
  provider: "smtp" | "brevo" | "console";
  messageId?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<EmailDeliveryResult>;
}

class SmtpEmailProvider implements EmailProvider {
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    try {
      const info = await this.transporter.sendMail({
        from: env.EMAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });

      if (env.NODE_ENV === "development") {
        console.info(
          `[EmailService:smtp] Delivered '${message.template}' email (messageId: ${info.messageId}).`,
        );
      }

      return {
        delivered: true,
        provider: "smtp",
        messageId: info.messageId,
      };
    } catch (error) {
      if (env.NODE_ENV === "development") {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String((error as { code?: unknown }).code)
            : "SMTP_ERROR";
        console.error(`[EmailService:smtp] Delivery failed (${code}).`);
      }
      // Never leak SMTP credentials or raw tokens on delivery failure
      throw new AppError("Unable to send email at this time", 502);
    }
  }
}

function parseFromHeader(fromValue: string): { name?: string; email: string } {
  const match = fromValue.match(/^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/);
  if (match?.[2]) {
    const name = match[1]?.trim();
    return name ? { name, email: match[2].trim() } : { email: match[2].trim() };
  }
  return { email: fromValue.trim() };
}

export class BrevoEmailProvider implements EmailProvider {
  private readonly apiKey: string | undefined;

  constructor(apiKey: string | undefined = env.BREVO_API_KEY) {
    this.apiKey = apiKey;
  }

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    if (!this.apiKey) {
      throw new AppError("Brevo email provider is not configured", 500);
    }

    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": this.apiKey,
        },
        body: JSON.stringify({
          sender: parseFromHeader(env.EMAIL_FROM),
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
        }),
      });

      if (!response.ok) {
        if (env.NODE_ENV === "development") {
          console.error(`[EmailService:brevo] API returned HTTP ${response.status}.`);
        }
        throw new AppError("Unable to send email at this time", 502);
      }

      const payload = (await response.json().catch(() => ({}))) as { messageId?: string };

      if (env.NODE_ENV === "development") {
        console.info(
          `[EmailService:brevo] Delivered '${message.template}' email (messageId: ${payload.messageId ?? "ok"}).`,
        );
      }

      return {
        delivered: true,
        provider: "brevo",
        messageId: payload.messageId,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      if (env.NODE_ENV === "development") {
        console.error("[EmailService:brevo] Network request failed.");
      }
      throw new AppError("Unable to send email at this time", 502);
    }
  }
}

class DevConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    if (env.NODE_ENV === "production") {
      throw new AppError("Email delivery provider is not configured for production", 500);
    }

    if (env.NODE_ENV !== "test") {
      // Never log raw verification/reset tokens, URLs containing tokens, or secrets
      console.info(
        `[EmailService:console] SMTP not configured; simulated '${message.template}' email for recipient domain '${message.to.split("@")[1] ?? "unknown"}'.`,
      );
    }

    return {
      delivered: false,
      provider: "console",
    };
  }
}

export class EmailService {
  private provider: EmailProvider;

  constructor(provider?: EmailProvider) {
    this.provider = provider ?? this.createDefaultProvider();
  }

  private createDefaultProvider(): EmailProvider {
    if (env.EMAIL_PROVIDER === "brevo") {
      return new BrevoEmailProvider();
    }
    if (env.EMAIL_PROVIDER === "smtp") {
      return new SmtpEmailProvider();
    }
    return new DevConsoleEmailProvider();
  }

  public setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  public async sendVerificationEmail(params: {
    to: string;
    firstName: string;
    token: string;
    expiresInHours: number;
  }): Promise<EmailDeliveryResult> {
    const verificationUrl = `${env.APP_URL}/verify-email?token=${encodeURIComponent(params.token)}`;
    const content = buildVerificationEmail({
      firstName: params.firstName,
      verificationUrl,
      expiresInHours: params.expiresInHours,
      logoUrl: resolveEmailLogoUrl(),
    });

    return this.provider.send({
      to: params.to,
      subject: content.subject,
      template: "email_verification",
      text: content.text,
      html: content.html,
    });
  }

  public async sendPasswordResetEmail(params: {
    to: string;
    firstName: string;
    token: string;
    expiresInMinutes: number;
  }): Promise<EmailDeliveryResult> {
    const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(params.token)}`;
    const content = buildPasswordResetEmail({
      firstName: params.firstName,
      resetUrl,
      expiresInMinutes: params.expiresInMinutes,
      logoUrl: resolveEmailLogoUrl(),
    });

    return this.provider.send({
      to: params.to,
      subject: content.subject,
      template: "password_reset",
      text: content.text,
      html: content.html,
    });
  }

  public async sendNotificationEmail(params: {
    to: string;
    title: string;
    message: string;
    actionUrl?: string | null;
  }): Promise<EmailDeliveryResult> {
    const resolvedUrl = params.actionUrl
      ? params.actionUrl.startsWith("http")
        ? params.actionUrl
        : `${env.APP_URL}${params.actionUrl.startsWith("/") ? "" : "/"}${params.actionUrl}`
      : env.APP_URL;

    const content = buildNotificationEmail({
      title: params.title,
      message: params.message,
      actionUrl: resolvedUrl,
      logoUrl: resolveEmailLogoUrl(),
    });

    return this.provider.send({
      to: params.to,
      subject: content.subject,
      template: "notification",
      text: content.text,
      html: content.html,
    });
  }
}

export const emailService = new EmailService();
