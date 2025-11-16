import nodemailer from "nodemailer";

const SMTP_DISABLED = process.env.SMTP_DISABLED === "true";

export class MailerService {
  private transporter: any;
  private from: string;

  constructor() {
    this.from = process.env.FROM_EMAIL || "no-reply@example.com";
    if (!SMTP_DISABLED) {
      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT || 587);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: user && pass ? { user, pass } : undefined,
      });
    } else {
      this.transporter = null;
    }
  }

  async sendMail(to: string, subject: string, html: string, text?: string) {
    if (SMTP_DISABLED) {
      console.log("[Mailer] SMTP disabled; email not sent. Dump:");
      console.log({ to, subject, text, html });
      return;
    }
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text: text || html.replace(/<[^>]+>/g, ""),
      html,
    });
  }
}
