import nodemailer from 'nodemailer';
import { config } from './config.js';

let transporter = null;

export function isMailerConfigured() {
  return Boolean(config.smtp.host && config.smtp.user);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.password },
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, html, text }) {
  if (!isMailerConfigured()) {
    console.warn(`[mailer] SMTP no configurado; correo a ${to} omitido: ${subject}`);
    return { skipped: true };
  }
  return getTransporter().sendMail({
    from: config.smtp.from || config.smtp.user,
    to,
    subject,
    html,
    text,
  });
}

export async function sendMagicLinkEmail(email, link) {
  return sendMail({
    to: email,
    subject: 'Tu enlace de acceso a ClusterAG',
    text: `Inicia sesión en ClusterAG con este enlace (válido ${config.magicLinkTtlMinutes} minutos):\n\n${link}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2>ClusterAG</h2>
        <p>Haz clic para iniciar sesión. El enlace es válido por ${config.magicLinkTtlMinutes} minutos.</p>
        <p><a href="${link}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Iniciar sesión</a></p>
        <p style="color:#6b7280;font-size:12px">Si no solicitaste este enlace, ignora este correo.</p>
      </div>`,
  });
}
