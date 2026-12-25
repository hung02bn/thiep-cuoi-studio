import {
  DEFAULT_WEDDING_CONFIG,
  GuestWish,
  RsvpEntry,
  SIDE_LABELS,
  WeddingConfig,
  WeddingThemeId,
} from '../types/wedding';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function hasOversizedEmbeddedImages(config: WeddingConfig): boolean {
  const heroTooLarge = config.heroImage.startsWith('data:') && config.heroImage.length > 24000;
  const galleryTooLarge = config.galleryImages.some(
    (u) => u.startsWith('data:') && u.length > 16000
  );
  return heroTooLarge || galleryTooLarge;
}

export function encodeInviteToUrl(config: WeddingConfig, guestName?: string): string {
  // Strip very large base64 images if needed so URL stays practical
  const compact: WeddingConfig = {
    ...config,
    heroImage:
      config.heroImage.startsWith('data:') && config.heroImage.length > 24000
        ? DEFAULT_WEDDING_CONFIG.heroImage
        : config.heroImage,
    galleryImages: config.galleryImages.filter((u) => !u.startsWith('data:') || u.length <= 16000),
  };
  const encoded = toBase64Url(JSON.stringify(compact));
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('invite', encoded);
  if (guestName && guestName.trim()) {
    url.searchParams.set('to', guestName.trim());
  }
  return url.toString();
}

export function getGuestNameFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('to')?.trim() || '';
  } catch {
    return '';
  }
}

export function getInviteIdFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('id')?.trim() || '';
  } catch {
    return '';
  }
}

export function buildShortInviteUrl(id: string, guestName?: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('id', id);
  if (guestName && guestName.trim()) {
    url.searchParams.set('to', guestName.trim());
  }
  return url.toString();
}

function mergeWeddingConfig(parsed: Partial<WeddingConfig>): WeddingConfig {
  return {
    ...DEFAULT_WEDDING_CONFIG,
    ...parsed,
    banks: {
      groom: { ...DEFAULT_WEDDING_CONFIG.banks.groom, ...(parsed.banks?.groom ?? {}) },
      bride: { ...DEFAULT_WEDDING_CONFIG.banks.bride, ...(parsed.banks?.bride ?? {}) },
    },
    events: Array.isArray(parsed.events) ? parsed.events : DEFAULT_WEDDING_CONFIG.events,
    story: Array.isArray(parsed.story) ? parsed.story : DEFAULT_WEDDING_CONFIG.story,
    galleryImages: Array.isArray(parsed.galleryImages)
      ? parsed.galleryImages
      : DEFAULT_WEDDING_CONFIG.galleryImages,
  };
}

export async function createCloudInvite(config: WeddingConfig): Promise<string | null> {
  try {
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ config }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; id?: string };
    return data.ok && typeof data.id === 'string' ? data.id : null;
  } catch {
    return null;
  }
}

export async function fetchCloudInvite(id: string): Promise<WeddingConfig | null> {
  try {
    const res = await fetch(`/api/invites/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; config?: Partial<WeddingConfig> };
    if (!data.ok || !data.config) return null;
    return mergeWeddingConfig(data.config);
  } catch {
    return null;
  }
}

export async function fetchCloudWishes(id: string): Promise<GuestWish[] | null> {
  try {
    const res = await fetch(`/api/invites/${encodeURIComponent(id)}/wishes`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; wishes?: GuestWish[] };
    return data.ok && Array.isArray(data.wishes) ? data.wishes : null;
  } catch {
    return null;
  }
}

export async function postCloudWish(
  id: string,
  name: string,
  message: string
): Promise<GuestWish[] | null> {
  try {
    const res = await fetch(`/api/invites/${encodeURIComponent(id)}/wishes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name, message }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; wishes?: GuestWish[] };
    return data.ok && Array.isArray(data.wishes) ? data.wishes : null;
  } catch {
    return null;
  }
}

export async function postCloudRsvp(
  id: string,
  entry: Omit<RsvpEntry, 'id' | 'createdAt'>
): Promise<boolean> {
  try {
    const res = await fetch(`/api/invites/${encodeURIComponent(id)}/rsvps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(entry),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function decodeInviteFromUrl(): WeddingConfig | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite');
    if (!token) return null;
    const parsed = JSON.parse(fromBase64Url(token)) as Partial<WeddingConfig>;
    return mergeWeddingConfig(parsed);
  } catch {
    return null;
  }
}

export async function postToWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const url = webhookUrl.trim();
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    // Fallback for Google Apps Script / CORS-restricted webhooks
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      return true;
    } catch {
      return false;
    }
  }
}

export async function fetchWishesFromWebhook(
  webhookUrl: string,
  slug: string
): Promise<GuestWish[] | null> {
  const raw = webhookUrl.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    u.searchParams.set('type', 'wishes');
    if (slug) {
      u.searchParams.set('slug', slug);
    }
    const res = await fetch(u.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { wishes?: unknown } | unknown[];
    const list = Array.isArray(json)
      ? json
      : json && typeof json === 'object' && Array.isArray(json.wishes)
      ? json.wishes
      : null;
    if (!list) return null;

    const result: GuestWish[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i] as Record<string, unknown> | null;
      if (!item || typeof item !== 'object') continue;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      const message = typeof item.message === 'string' ? item.message.trim() : '';
      if (!name || !message) continue;
      result.push({
        id: typeof item.id === 'string' && item.id ? item.id : `remote-${i}-${Date.now()}`,
        name,
        message,
        createdAt:
          typeof item.createdAt === 'string' && item.createdAt
            ? item.createdAt
            : new Date().toISOString(),
      });
    }
    return result;
  } catch {
    return null;
  }
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

  if (data.type === 'rsvp') {
    var sheet = ss.getSheetByName('RSVP') || ss.insertSheet('RSVP');
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['Thời gian', 'Slug', 'Cặp đôi', 'Họ tên', 'SĐT', 'Phía khách', 'Tham dự', 'Số người', 'Ghi chú']);
    }
    sheet.appendRow([
      data.createdAt || new Date().toISOString(),
      data.slug || '',
      data.couple || '',
      data.name || '',
      data.phone || '',
      data.side || '',
      data.attending === 'yes' ? 'Sẽ tham dự' : 'Vắng mặt',
      data.guestsCount || 0,
      data.note || ''
    ]);
  } else if (data.type === 'wish') {
    var wSheet = ss.getSheetByName('LoiChuc') || ss.insertSheet('LoiChuc');
    if (wSheet.getLastRow() === 0) {
      wSheet.appendRow(['Thời gian', 'Slug', 'Cặp đôi', 'Tên khách', 'Lời chúc']);
    }
    wSheet.appendRow([
      data.createdAt || new Date().toISOString(),
      data.slug || '',
      data.couple || '',
      data.name || '',
      data.message || ''
    ]);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var wSheet = ss.getSheetByName('LoiChuc');
  var targetSlug = (e && e.parameter && e.parameter.slug) || '';
  var wishes = [];

  if (wSheet && wSheet.getLastRow() > 1) {
    var rows = wSheet.getRange(2, 1, wSheet.getLastRow() - 1, 5).getValues();
    for (var i = rows.length - 1; i >= 0; i--) {
      var row = rows[i];
      var rowSlug = String(row[1] || '');
      if (targetSlug && rowSlug && rowSlug !== targetSlug) continue;
      var name = String(row[3] || '').trim();
      var message = String(row[4] || '').trim();
      if (!name || !message) continue;
      wishes.push({
        id: 'gs-' + (i + 2),
        createdAt: String(row[0] || ''),
        name: name,
        message: message
      });
    }
  }

  return ContentService
    .createTextOutput(JSON.stringify({ wishes: wishes }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

function formatUtcCalendarStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function getWeddingCalendarMeta(config: WeddingConfig) {
  const start = new Date(config.weddingDateIso);
  const validStart = Number.isNaN(start.getTime()) ? new Date(Date.now() + 86400000) : start;
  const end = new Date(validStart.getTime() + 3 * 60 * 60 * 1000);
  const mainEvent =
    config.events.length > 0 ? config.events[config.events.length - 1] : undefined;
  const location = mainEvent
    ? `${mainEvent.venueName}${mainEvent.address ? ` - ${mainEvent.address}` : ''}`
    : config.groomAddress;
  const title = `Lễ Cưới ${config.groomName} & ${config.brideName}`;
  const details = `${config.heroGreeting}\n${config.lunarDateText}`;
  return { validStart, end, location, title, details };
}

export function getGoogleCalendarUrl(config: WeddingConfig): string {
  const { validStart, end, location, title, details } = getWeddingCalendarMeta(config);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatUtcCalendarStamp(validStart)}/${formatUtcCalendarStamp(end)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(config: WeddingConfig): void {
  const { validStart, end, location, title, details } = getWeddingCalendarMeta(config);
  const escIcs = (s: string) => s.replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thiep Cuoi Studio//VI',
    'BEGIN:VEVENT',
    `UID:${config.slug || 'wedding'}-${Date.now()}@thiepcuoistudio`,
    `DTSTAMP:${formatUtcCalendarStamp(new Date())}`,
    `DTSTART:${formatUtcCalendarStamp(validStart)}`,
    `DTEND:${formatUtcCalendarStamp(end)}`,
    `SUMMARY:${escIcs(title)}`,
    `DESCRIPTION:${escIcs(details)}`,
    `LOCATION:${escIcs(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `le-cuoi-${config.slug || 'chung-doi'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRsvpsToCsv(rsvps: RsvpEntry[], slug: string): void {
  const escCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const headers = ['Họ tên', 'SĐT', 'Phía khách', 'Trạng thái', 'Số người', 'Ghi chú', 'Thời gian'];
  const rows = rsvps.map((r) => [
    r.name,
    r.phone || '',
    SIDE_LABELS[r.side] || r.side,
    r.attending === 'yes' ? 'Sẽ tham dự' : 'Vắng mặt',
    r.guestsCount,
    r.note || '',
    r.createdAt,
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escCsv).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `danh-sach-rsvp-${slug || 'khach-moi'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getVietQrUrl(bankBin: string, accountNumber: string, accountHolder: string): string {
  const cleanAcc = encodeURIComponent(accountNumber.replace(/\s+/g, ''));
  const cleanName = encodeURIComponent(accountHolder.trim());
  return `https://img.vietqr.io/image/${bankBin}-${cleanAcc}-compact2.png?accountName=${cleanName}`;
}

export function slugifyCouple(groom: string, bride: string): string {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return `${norm(groom) || 'chu-re'}-${norm(bride) || 'co-dau'}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const THEME_CSS_VARS: Record<
  WeddingThemeId,
  { bg: string; card: string; text: string; muted: string; primary: string; accent: string; border: string }
> = {
  'classic-crimson': {
    bg: '#fffaf5',
    card: '#ffffff',
    text: '#291c1a',
    muted: '#6b534e',
    primary: '#991b1b',
    accent: '#d97706',
    border: '#ead8cc',
  },
  'ivory-minimal': {
    bg: '#faf7f2',
    card: '#ffffff',
    text: '#2e2620',
    muted: '#736559',
    primary: '#3f362e',
    accent: '#b48a5a',
    border: '#e7dfd4',
  },
  'sage-garden': {
    bg: '#f4f8f5',
    card: '#ffffff',
    text: '#1e2e25',
    muted: '#556b5e',
    primary: '#2d5a43',
    accent: '#c08b5c',
    border: '#d6e3da',
  },
  'midnight-gold': {
    bg: '#0f1420',
    card: '#171e2e',
    text: '#f5efe6',
    muted: '#b5ab99',
    primary: '#d4af37',
    accent: '#f3d98b',
    border: '#2c354b',
  },
};

export function generateStandaloneHtml(config: WeddingConfig): string {
  const t = THEME_CSS_VARS[config.theme] || THEME_CSS_VARS['classic-crimson'];
  const groomQr = getVietQrUrl(
    config.banks.groom.bankBin,
    config.banks.groom.accountNumber,
    config.banks.groom.accountHolder
  );
  const brideQr = getVietQrUrl(
    config.banks.bride.bankBin,
    config.banks.bride.accountNumber,
    config.banks.bride.accountHolder
  );
  const gCalUrl = getGoogleCalendarUrl(config);
  const hasMusic = Boolean(config.musicEnabled && config.musicUrl.trim());

  const petalsHtml = config.showFallingPetals
    ? `<div class="petals-layer" aria-hidden="true">${Array.from({ length: 12 })
        .map(
          (_, i) =>
            `<span class="petal" style="left:${(i * 8.5 + 4) % 98}%;animation-duration:${7 + (i % 5) * 2}s;animation-delay:${(i % 4) * 1.2}s;"></span>`
        )
        .join('')}</div>`
    : '';

  const eventsHtml = config.events
    .map(
      (ev) => `
      <div class="card">
        <div class="badge">${escapeHtml(ev.dateTime)}</div>
        <h3>${escapeHtml(ev.title)}</h3>
        <p><strong>${escapeHtml(ev.venueName)}</strong></p>
        <p class="muted">${escapeHtml(ev.address)}</p>
        ${ev.mapUrl ? `<a class="btn-outline" href="${escapeHtml(ev.mapUrl)}" target="_blank" rel="noopener">Xem bản đồ</a>` : ''}
      </div>`
    )
    .join('');

  const storyHtml = config.story
    .map(
      (st) => `
      <div class="timeline-item">
        <div class="timeline-date">${escapeHtml(st.date)}</div>
        <h4>${escapeHtml(st.title)}</h4>
        <p class="muted">${escapeHtml(st.description)}</p>
      </div>`
    )
    .join('');

  const galleryHtml = config.galleryImages
    .map(
      (src) =>
        `<img src="${escapeHtml(src)}" alt="Ảnh cưới" class="gallery-img" loading="lazy" onclick="openLightbox(this.src)" />`
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Thiệp Cưới — ${escapeHtml(config.groomName)} &amp; ${escapeHtml(config.brideName)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&family=Great+Vibes&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root { --bg:${t.bg}; --card:${t.card}; --text:${t.text}; --muted:${t.muted}; --primary:${t.primary}; --accent:${t.accent}; --border:${t.border}; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { background:var(--bg); color:var(--text); font-family:'Be Vietnam Pro',sans-serif; line-height:1.65; overflow-x:hidden; }
    .wrap { max-width:860px; margin:0 auto; padding:32px 18px 72px; position:relative; z-index:2; }
    .hero { text-align:center; padding:44px 20px; background:var(--card); border:1px solid var(--border); border-radius:24px; box-shadow:0 18px 40px rgba(0,0,0,.06); margin-bottom:28px; }
    .script { font-family:'Great Vibes',cursive; font-size:clamp(2.4rem,6vw,4rem); color:var(--primary); line-height:1.2; margin:10px 0; }
    .muted { color:var(--muted); font-size:0.95rem; }
    .guest-banner { display:inline-block; margin:8px auto 6px; padding:6px 16px; border-radius:999px; border:1px solid var(--accent); background:var(--bg); font-size:0.92rem; font-weight:600; color:var(--primary); }
    .hero-img { width:100%; max-height:440px; object-fit:cover; border-radius:18px; margin-top:22px; }
    .countdown { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; max-width:440px; margin:22px auto 0; }
    .cd-box { background:var(--bg); border:1px solid var(--border); border-radius:14px; padding:10px 6px; }
    .cd-num { font-size:1.5rem; font-weight:700; color:var(--primary); }
    .section { background:var(--card); border:1px solid var(--border); border-radius:20px; padding:28px 22px; margin-bottom:24px; }
    .section-title { font-family:'Playfair Display',serif; font-size:1.65rem; color:var(--primary); text-align:center; margin-bottom:18px; }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:16px; }
    .card { background:var(--bg); border:1px solid var(--border); border-radius:16px; padding:18px; text-align:center; }
    .badge { display:inline-block; font-size:0.8rem; font-weight:600; color:var(--accent); border:1px solid var(--border); padding:4px 12px; border-radius:999px; margin-bottom:10px; }
    .btn-outline { display:inline-block; margin-top:12px; padding:8px 16px; border:1px solid var(--primary); color:var(--primary); background:transparent; border-radius:999px; text-decoration:none; font-size:0.88rem; font-weight:600; cursor:pointer; }
    .timeline-item { border-left:2px solid var(--accent); padding:0 0 18px 16px; margin-left:8px; }
    .timeline-date { font-size:0.82rem; font-weight:700; color:var(--accent); }
    .gallery { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; }
    .gallery-img { width:100%; height:220px; object-fit:cover; border-radius:14px; cursor:pointer; }
    .qr-img { width:200px; height:200px; object-fit:contain; border-radius:12px; background:#fff; padding:8px; margin:10px auto; display:block; border:1px solid var(--border); }
    .gate { position:fixed; inset:0; background:var(--bg); z-index:99; display:flex; align-items:center; justify-content:center; padding:24px; transition:opacity .5s; }
    .gate-card { max-width:440px; width:100%; background:var(--card); border:2px solid var(--accent); border-radius:24px; padding:36px 24px; text-align:center; box-shadow:0 24px 60px rgba(0,0,0,.15); }
    .btn-primary { margin-top:20px; padding:12px 28px; border:none; border-radius:999px; background:var(--primary); color:#fff; font-weight:600; font-size:1rem; cursor:pointer; }
    .petals-layer { pointer-events:none; position:fixed; inset:0; overflow:hidden; z-index:1; }
    .petal { position:absolute; top:-30px; width:12px; height:16px; background:var(--accent); opacity:0.28; border-radius:60% 40% 60% 40%; animation:petal-fall linear infinite; }
    @keyframes petal-fall { 0% { transform:translateY(-20px) rotate(0deg); } 100% { transform:translateY(105vh) rotate(360deg); } }
    .lightbox { position:fixed; inset:0; z-index:100; background:rgba(0,0,0,.85); display:none; align-items:center; justify-content:center; padding:20px; }
    .lightbox.open { display:flex; }
    .lightbox img { max-width:92vw; max-height:88vh; border-radius:14px; }
    .music-fab { position:fixed; bottom:20px; right:20px; z-index:90; padding:10px 16px; border-radius:999px; border:1px solid var(--accent); background:var(--card); color:var(--primary); font-weight:600; font-size:0.85rem; cursor:pointer; box-shadow:0 10px 25px rgba(0,0,0,.15); }
  </style>
</head>
<body>
  ${petalsHtml}
  ${hasMusic ? `<audio id="bg-music" src="${escapeHtml(config.musicUrl)}" loop preload="none"></audio><button id="music-btn" class="music-fab" onclick="toggleMusic()">🎵 Bật nhạc</button>` : ''}
  ${config.showEnvelopeGate ? `
  <div id="gate" class="gate">
    <div class="gate-card">
      <div class="muted" style="letter-spacing:2px;text-transform:uppercase;font-size:.8rem;">Thiệp Mời Thành Hôn</div>
      <div id="gate-guest" class="guest-banner" style="display:none;"></div>
      <div class="script">${escapeHtml(config.groomName)} &amp; ${escapeHtml(config.brideName)}</div>
      <p class="muted">${escapeHtml(config.lunarDateText)}</p>
      <button class="btn-primary" onclick="openGate()">Mở Thiệp Mời</button>
    </div>
  </div>` : ''}
  <div class="wrap">
    <section class="hero">
      <div class="muted" style="letter-spacing:2.5px;text-transform:uppercase;font-size:.82rem;">Save The Date</div>
      <div id="hero-guest" class="guest-banner" style="display:none;"></div>
      <h1 class="script">${escapeHtml(config.groomName)} &amp; ${escapeHtml(config.brideName)}</h1>
      <p class="muted">${escapeHtml(config.heroGreeting)}</p>
      <p style="margin-top:8px;font-weight:600;color:var(--accent);">${escapeHtml(config.lunarDateText)}</p>
      <div class="countdown" id="cd">
        <div class="cd-box"><div class="cd-num" id="d">0</div><div class="muted">Ngày</div></div>
        <div class="cd-box"><div class="cd-num" id="h">0</div><div class="muted">Giờ</div></div>
        <div class="cd-box"><div class="cd-num" id="m">0</div><div class="muted">Phút</div></div>
        <div class="cd-box"><div class="cd-num" id="s">0</div><div class="muted">Giây</div></div>
      </div>
      <div>
        <a class="btn-outline" href="${escapeHtml(gCalUrl)}" target="_blank" rel="noopener">📅 Thêm vào Google Calendar</a>
      </div>
      ${config.heroImage ? `<img src="${escapeHtml(config.heroImage)}" alt="Ảnh cưới" class="hero-img" />` : ''}
      <p class="muted" style="margin-top:18px;font-style:italic;">${escapeHtml(config.heroQuote)}</p>
    </section>

    <section class="section">
      <h2 class="section-title">Gia Đình Hai Bên</h2>
      <div class="grid-2">
        <div class="card">
          <div class="badge">Nhà Trai</div>
          <p><strong>${escapeHtml(config.groomFather)}</strong></p>
          <p><strong>${escapeHtml(config.groomMother)}</strong></p>
          <p class="muted" style="margin-top:8px;">${escapeHtml(config.groomAddress)}</p>
        </div>
        <div class="card">
          <div class="badge">Nhà Gái</div>
          <p><strong>${escapeHtml(config.brideFather)}</strong></p>
          <p><strong>${escapeHtml(config.brideMother)}</strong></p>
          <p class="muted" style="margin-top:8px;">${escapeHtml(config.brideAddress)}</p>
        </div>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">Thời Gian &amp; Địa Điểm</h2>
      <div class="grid-2">${eventsHtml}</div>
    </section>

    ${config.story.length ? `<section class="section"><h2 class="section-title">Chuyện Tình Yêu</h2>${storyHtml}</section>` : ''}
    ${config.galleryImages.length ? `<section class="section"><h2 class="section-title">Album Ảnh Cưới</h2><div class="gallery">${galleryHtml}</div></section>` : ''}

    <section class="section">
      <h2 class="section-title">Hộp Mừng Cưới</h2>
      <div class="grid-2">
        <div class="card">
          <div class="badge">${escapeHtml(config.banks.groom.roleLabel)}</div>
          <img class="qr-img" src="${escapeHtml(groomQr)}" alt="QR Chú Rể" />
          <p><strong>${escapeHtml(config.banks.groom.bankName)}</strong></p>
          <p>${escapeHtml(config.banks.groom.accountNumber)}</p>
          <p class="muted">${escapeHtml(config.banks.groom.accountHolder)}</p>
          <button type="button" class="btn-outline" onclick="copyStk(this, '${escapeHtml(config.banks.groom.accountNumber)}')">Copy Số Tài Khoản</button>
        </div>
        <div class="card">
          <div class="badge">${escapeHtml(config.banks.bride.roleLabel)}</div>
          <img class="qr-img" src="${escapeHtml(brideQr)}" alt="QR Cô Dâu" />
          <p><strong>${escapeHtml(config.banks.bride.bankName)}</strong></p>
          <p>${escapeHtml(config.banks.bride.accountNumber)}</p>
          <p class="muted">${escapeHtml(config.banks.bride.accountHolder)}</p>
          <button type="button" class="btn-outline" onclick="copyStk(this, '${escapeHtml(config.banks.bride.accountNumber)}')">Copy Số Tài Khoản</button>
        </div>
      </div>
    </section>
  </div>

  <div id="lb" class="lightbox" onclick="this.classList.remove('open')">
    <img id="lb-img" src="" alt="Ảnh phóng to" onclick="event.stopPropagation()" />
  </div>

  <script>
    (function(){
      var to = new URLSearchParams(window.location.search).get('to');
      if (to && to.trim()) {
        var text = 'Trân trọng kính mời: ' + to.trim();
        ['gate-guest', 'hero-guest'].forEach(function(id){
          var el = document.getElementById(id);
          if (el) { el.textContent = text; el.style.display = 'inline-block'; }
        });
      }
    })();
    function openGate() {
      var gate = document.getElementById('gate');
      if (gate) { gate.style.opacity = '0'; setTimeout(function(){ gate.remove(); }, 450); }
      var audio = document.getElementById('bg-music');
      var btn = document.getElementById('music-btn');
      if (audio && audio.paused) {
        audio.play().then(function(){ if (btn) btn.textContent = '🔊 Đang phát nhạc'; }).catch(function(){});
      }
    }
    function toggleMusic() {
      var audio = document.getElementById('bg-music');
      var btn = document.getElementById('music-btn');
      if (!audio) return;
      if (audio.paused) {
        audio.play().then(function(){ if (btn) btn.textContent = '🔊 Đang phát nhạc'; }).catch(function(){});
      } else {
        audio.pause();
        if (btn) btn.textContent = '🎵 Bật nhạc';
      }
    }
    function copyStk(btn, num) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(num).then(function(){
          var old = btn.textContent;
          btn.textContent = '✓ Đã copy STK';
          setTimeout(function(){ btn.textContent = old; }, 1800);
        });
      }
    }
    function openLightbox(src) {
      var lb = document.getElementById('lb');
      var img = document.getElementById('lb-img');
      if (lb && img) { img.src = src; lb.classList.add('open'); }
    }
    const target = new Date("${escapeHtml(config.weddingDateIso)}").getTime();
    function tick() {
      const diff = Math.max(0, target - Date.now());
      document.getElementById('d').textContent = Math.floor(diff / 86400000);
      document.getElementById('h').textContent = Math.floor((diff % 86400000) / 3600000);
      document.getElementById('m').textContent = Math.floor((diff % 3600000) / 60000);
      document.getElementById('s').textContent = Math.floor((diff % 60000) / 1000);
    }
    tick(); setInterval(tick, 1000);
  </script>
</body>
</html>`;
}

export function downloadStandaloneHtml(config: WeddingConfig): void {
  const html = generateStandaloneHtml(config);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `thiep-cuoi-${config.slug || 'chung-doi'}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
