import type { MailMessage } from '../mail/mail.service';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tells someone that their account was closed, why, and whom to write to if they want it back. */
export function banEmail(to: string, name: string, reason: string, contact: string, site: string): MailMessage {
  const back = `If you think this is a mistake, or you want your account back, write to ${contact} from this email address and tell us what happened. A person will read it.`;
  const p = 'margin:0 0 16px;font-size:15px;line-height:1.6;color:#111827';
  return {
    to,
    subject: 'Your Tulio account has been closed',
    text: `Hello ${name},\n\nYour Tulio account has been closed because it broke our rules.\n\nReason: ${reason}\n\nYou can no longer sign in, and your artworks are no longer shown.\n\n${back}\n\nTulio\n${site}`,
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your Tulio account has been closed</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px;color:#4f46e5;font-size:20px;font-weight:700"><img src="${site}/icon-192.png" width="42" height="42" alt="" style="vertical-align:middle;border:0;border-radius:10px"><span style="vertical-align:middle;padding-left:9px">Tulio</span></td></tr>
<tr><td style="background:#fff;border-radius:14px;padding:28px 26px">
<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#111827">Your account has been closed</h1>
<p style="${p}">Hello ${escape(name)},</p>
<p style="${p}">Your Tulio account has been closed because it broke our rules.</p>
<div style="margin:0 0 16px;padding:14px 16px;background:#f9fafb;border-radius:10px;font-size:15px;line-height:1.6;color:#111827;white-space:pre-wrap"><b>Reason</b><br>${escape(reason)}</div>
<p style="${p}">You can no longer sign in, and your artworks are no longer shown.</p>
<p style="${p}">${escape(back)}</p>
<p style="margin:0"><a href="mailto:${encodeURI(contact)}?subject=${encodeURIComponent('My closed Tulio account')}" style="display:inline-block;padding:12px 20px;background:#4f46e5;border-radius:999px;color:#fff;font-size:15px;font-weight:600;text-decoration:none">Write to Tulio</a></p>
</td></tr></table></td></tr></table>
</body></html>`,
  };
}
