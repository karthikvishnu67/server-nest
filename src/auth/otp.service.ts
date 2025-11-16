import { PrismaService } from "../prisma/prisma.service";
import { MailerService } from "./mailer.service";
import { randomInt } from "crypto";

export class OtpService {
  constructor(private prisma: PrismaService, private mailer: MailerService) {}

  private makeCode(): string {
    const n = randomInt(0, 1000000);
    return String(n).padStart(6, "0");
  }

  async requestOtp(email: string) {
    const code = this.makeCode();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 10); // 10 minutes

    // store in DB
    await this.prisma.otpCode.create({
      data: {
        email,
        code,
        expiresAt,
      },
    });

    const html = `<p>Your one-time login code is: <strong>${code}</strong></p><p>It expires in 10 minutes.</p>`;
    const text = `Your one-time login code is: ${code} (expires in 10 minutes)`;

    await this.mailer.sendMail(email, "Your OTP code", html, text);

    return { ok: true, expiresAt };
  }

  async verifyOtp(email: string, code: string) {
    const otp = await this.prisma.otpCode.findFirst({
      where: { email, code, used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!otp) return { ok: false, reason: "Invalid or expired code" };

    await this.prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
    return { ok: true };
  }
}
