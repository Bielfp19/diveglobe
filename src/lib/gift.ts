export interface GiftData { n: string; f?: string; m?: string }
export const encodeGift = (g: GiftData) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(g)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export function decodeGift(hash: string): GiftData | null {
  const m = hash.match(/^#regal=([\w-]+)$/); if (!m) return null
  try {
    const raw = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), g = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))))
    const cut = (x: unknown, n: number) => typeof x === 'string' && x ? x.slice(0, n) : undefined, n = cut(g?.n, 60)
    return n ? { n, f: cut(g.f, 60), m: cut(g.m, 600) } : null
  } catch { return null }
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
/** Textos del correo, ya traducidos. */
export interface MailWords { subject: string; lead: string; open: string; when?: string; foot: string }
/**
 * El correo del regalo, para pegarlo en un correo nuevo: tablas y estilos en línea, que es lo que respetan Gmail y Outlook.
 * Sin imágenes: un correo con imágenes pegadas suele llegar sin ellas.
 */
export function giftMail(to: string, from: string, url: string, w: MailWords) {
  const text = `${to}:\n\n${w.lead}\n${w.when ? `\n${w.when}\n` : ''}\n${w.open}: ${url}\n\n${from}`
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#077399;padding:28px 12px;font-family:Arial,Helvetica,sans-serif"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#f1fbf8;border:4px solid #0b1a20;border-radius:26px">
<tr><td style="padding:22px 26px 0;font:900 22px 'Arial Black',Arial,sans-serif;color:#077399;letter-spacing:-.5px">DiveGlobe</td></tr>
<tr><td style="padding:14px 26px 0;font:700 16px Arial,sans-serif;color:#0b1a20">${esc(w.subject)}</td></tr>
<tr><td style="padding:4px 26px 0;font:900 46px/1.05 'Arial Black',Arial,sans-serif;color:#0b1a20;letter-spacing:-1px">${esc(to)}</td></tr>
<tr><td style="padding:16px 26px 0;font:400 18px/1.45 Arial,sans-serif;color:#0b1a20">${esc(w.lead)}</td></tr>
${w.when ? `<tr><td style="padding:12px 26px 0;font:700 16px Arial,sans-serif;color:#0b1a20">${esc(w.when)}</td></tr>` : ''}
<tr><td style="padding:24px 26px 6px"><a href="${esc(url)}" style="display:inline-block;background:#ff5126;color:#0b1a20;border:4px solid #0b1a20;border-radius:20px;padding:14px 28px;font:900 20px Arial,sans-serif;text-decoration:none">${esc(w.open)}</a></td></tr>
<tr><td style="padding:14px 26px 24px;font:700 18px Arial,sans-serif;color:#0b1a20">${esc(from)}</td></tr>
</table>
<p style="max-width:520px;margin:14px auto 0;font:400 13px/1.4 Arial,sans-serif;color:#e3f6f8">${esc(w.foot)}<br><a href="${esc(url)}" style="color:#ffd426">${esc(url)}</a></p>
</td></tr></table>`
  return { subject: `${w.subject} ${to}`, text, html }
}
