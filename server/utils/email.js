import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  if (!env.emailHost || !env.emailUser || !env.emailPassword) {
    return null;
  }
  cachedTransporter = nodemailer.createTransport({
    host: env.emailHost,
    port: env.emailPort,
    secure: env.emailPort === 465,
    auth: {
      user: env.emailUser,
      pass: env.emailPassword,
    },
  });
  return cachedTransporter;
}

export async function sendEmail({ to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter) {
    if (!env.isTest) {
      console.log(`[Email Fallback] To: ${to} | Subject: ${subject}\n${text}`);
    }
    return { delivered: false, fallback: true };
  }

  const info = await transporter.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true, messageId: info.messageId };
}
