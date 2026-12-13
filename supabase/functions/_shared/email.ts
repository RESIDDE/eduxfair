// The one design for every emailed code: sign-up, password reset, admin sign-in.
//
// Tables and inline styles only: Gmail and Outlook drop most of what a web page
// could use.
//
// DARK MODE. Gmail's phone apps repaint emails and cannot be told not to: light
// backgrounds go dark and white text goes near-black, but gradients are left
// alone. White text on a dark gradient therefore became black on navy. So the
// header is a MID-tone gradient, on which white and near-black text both read,
// and everything else is plain dark text on plain white, which inverts cleanly.
// Do not darken these two colours, and do not put small text on them.

const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const FROM = '#5b6bf0';
const TO = '#8b5cf6';

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function codeEmail({ code, title, intro, note, recipient }: {
  code: string;
  title: string;
  intro: string;
  note: string;
  recipient: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f2fc">
  <!-- Inbox preview line. No code in it: previews show on locked phones. -->
  <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(intro)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f2fc" style="background:#f3f2fc">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:480px;background:#ffffff;border:1px solid #e4e2f5;border-radius:28px;border-collapse:separate;overflow:hidden;font-family:${FONT}">
        <tr><td align="center" bgcolor="${FROM}" style="background-color:${FROM};background-image:linear-gradient(135deg,${FROM},${TO});border-radius:27px 27px 0 0;padding:32px 20px 36px">
          <div style="font-size:19px;font-weight:800;color:#ffffff">Eduxfair</div>
          <h1 style="margin:26px 0 0;font-size:25px;line-height:1.25;font-weight:800;color:#ffffff">${escapeHtml(title)}</h1>
          <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 0;border-collapse:separate">
            <tr><td align="center" style="border:2px solid #c3c2fb;border-radius:20px;padding:18px 16px 18px 22px;font-family:${FONT};font-size:36px;line-height:1;font-weight:800;letter-spacing:6px;white-space:nowrap;color:#ffffff">${escapeHtml(code)}</td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:30px 32px 0;font-size:16px;line-height:1.6;color:#334155">${escapeHtml(intro)}</td></tr>
        <tr><td align="center" style="padding:14px 32px 0;font-size:14px;line-height:1.6;color:#64748b">${escapeHtml(note)}</td></tr>
        <tr><td style="padding:28px 32px 30px">
          <div style="border-top:1px solid #e8e7f5;padding-top:20px;text-align:center;font-size:12px;line-height:1.7;color:#64748b">Sent to ${escapeHtml(recipient)}<br>&copy; ${new Date().getFullYear()} Eduxfair</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
