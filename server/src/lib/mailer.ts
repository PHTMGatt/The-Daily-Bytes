import { appendFile } from 'fs/promises';
import { securityLog } from './securityLog.js';

// Sends the account emails (confirm your email, reset your password).
//
//   MAIL_TRANSPORT=brevo   Brevo's free email API (BREVO_API_KEY, MAIL_FROM). Production.
//   MAIL_TRANSPORT=outbox  A local "mail catcher": messages are kept in memory and, with
//                          MAIL_OUTBOX_FILE, written to a file. Development and tests only;
//                          refused in production, so one-time links never land on a server disk.
//   anything else          Email is off: the site works as before and no email features run.
//
// PUBLIC_APP_URL is the site address put in links. It is never taken from the request, so a forged
// Host header cannot point a reset link at someone else's site.

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Messages the outbox transport caught (development and tests). */
export const outbox: OutgoingMail[] = [];

const transport = () => {
  const name = (process.env.MAIL_TRANSPORT || '').trim().toLowerCase();
  if (name === 'outbox' && process.env.NODE_ENV === 'production') return '';
  if (name === 'brevo' && !(process.env.BREVO_API_KEY && process.env.MAIL_FROM)) return '';
  return name === 'brevo' || name === 'outbox' ? name : '';
};

/** The site address for links, without a trailing slash, or '' when unset or not http(s). */
export const publicAppUrl = () => {
  const raw = (process.env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && process.env.NODE_ENV !== 'production')) return '';
    return url.origin;
  } catch {
    return '';
  }
};

/** True when account emails can be sent: a transport and a site address are both set up. */
export const mailEnabled = () => Boolean(transport() && publicAppUrl());

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** A plain message with one button. Every value is escaped; the link is built by us, never by the reader. */
export const buildMail = (to: string, subject: string, lines: string[], button: { label: string; url: string }): OutgoingMail => ({
  to,
  subject,
  text: [...lines, '', `${button.label}: ${button.url}`, '', 'If you did not ask for this, ignore this email.'].join('\n'),
  html: [
    '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111">',
    ...lines.map((line) => `<p>${escapeHtml(line)}</p>`),
    `<p><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:10px 18px;background:#d61f3c;color:#fff;border-radius:8px;text-decoration:none">${escapeHtml(button.label)}</a></p>`,
    '<p style="color:#666;font-size:13px">If you did not ask for this, ignore this email.</p>',
    '</div>',
  ].join(''),
});

/** Sends one message. Never throws: a failed send is logged (without the address or link) and reported as false. */
export const sendMail = async (mail: OutgoingMail): Promise<boolean> => {
  const kind = transport();
  try {
    if (kind === 'outbox') {
      outbox.push(mail);
      if (process.env.MAIL_OUTBOX_FILE) await appendFile(process.env.MAIL_OUTBOX_FILE, `${JSON.stringify({ at: new Date().toISOString(), ...mail })}\n`);
      return true;
    }
    if (kind === 'brevo') {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY as string, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: process.env.MAIL_FROM, name: 'Daily Bytes' },
          to: [{ email: mail.to }],
          subject: mail.subject,
          textContent: mail.text,
          htmlContent: mail.html,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) securityLog('mail_failed', { status: response.status });
      return response.ok;
    }
    return false;
  } catch (error) {
    securityLog('mail_failed', { reason: error instanceof Error ? error.name : 'unknown' });
    return false;
  }
};
