import "server-only";
import nodemailer from "nodemailer";

export const mailEnabled = () => !!(process.env.SMTP_HOST && process.env.SMTP_FROM);

/** Sends one email through the SMTP server from .env. Returns false when SMTP is not configured or fails. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailEnabled()) return false;
  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
        : undefined,
    });
    await transport.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    return true;
  } catch (error) {
    console.error("[mail] send failed", error);
    return false;
  }
}
