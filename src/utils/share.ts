import { DEFAULT_WEDDING_CONFIG, WeddingConfig, WeddingThemeId } from '../types/wedding';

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

export function encodeInviteToUrl(config: WeddingConfig): string {
  // Strip very large base64 images if needed so URL stays practical
  const compact: WeddingConfig = {
    ...config,
    heroImage: config.heroImage.startsWith('data:') && config.heroImage.length > 24000
      ? DEFAULT_WEDDING_CONFIG.heroImage
      : config.heroImage,
    galleryImages: config.galleryImages.filter((u) => !u.startsWith('data:') || u.length <= 16000),
  };
  const encoded = toBase64Url(JSON.stringify(compact));
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('invite', encoded);
  return url.toString();
}

export function decodeInviteFromUrl(): WeddingConfig | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite');
    if (!token) return null;
    const parsed = JSON.parse(fromBase64Url(token)) as Partial<WeddingConfig>;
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
  } catch {
    return null;
  }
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

const THEME_CSS_VARS: Record<WeddingThemeId, { bg: string; card: string; text: string; muted: string; primary: string; accent: string; border: string }> = {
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
  const groomQr = getVietQrUrl(config.banks.groom.bankBin, config.banks.groom.accountNumber, config.banks.groom.accountHolder);
  const brideQr = getVietQrUrl(config.banks.bride.bankBin, config.banks.bride.accountNumber, config.banks.bride.accountHolder);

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
    .map((src) => `<img src="${escapeHtml(src)}" alt="Ảnh cưới" class="gallery-img" loading="lazy" />`)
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
    body { background:var(--bg); color:var(--text); font-family:'Be Vietnam Pro',sans-serif; line-height:1.65; }
    .wrap { max-width:860px; margin:0 auto; padding:32px 18px 72px; }
    .hero { text-align:center; padding:44px 20px; background:var(--card); border:1px solid var(--border); border-radius:24px; box-shadow:0 18px 40px rgba(0,0,0,.06); margin-bottom:28px; }
    .script { font-family:'Great Vibes',cursive; font-size:clamp(2.4rem,6vw,4rem); color:var(--primary); line-height:1.2; margin:10px 0; }
    .serif { font-family:'Playfair Display',serif; }
    .muted { color:var(--muted); font-size:0.95rem; }
    .hero-img { width:100%; max-height:440px; object-fit:cover; border-radius:18px; margin-top:22px; }
    .countdown { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; max-width:440px; margin:22px auto 0; }
    .cd-box { background:var(--bg); border:1px solid var(--border); border-radius:14px; padding:10px 6px; }
    .cd-num { font-size:1.5rem; font-weight:700; color:var(--primary); }
    .section { background:var(--card); border:1px solid var(--border); border-radius:20px; padding:28px 22px; margin-bottom:24px; }
    .section-title { font-family:'Playfair Display',serif; font-size:1.65rem; color:var(--primary); text-align:center; margin-bottom:18px; }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:16px; }
    .card { background:var(--bg); border:1px solid var(--border); border-radius:16px; padding:18px; text-align:center; }
    .badge { display:inline-block; font-size:0.8rem; font-weight:600; color:var(--accent); border:1px solid var(--border); padding:4px 12px; border-radius:999px; margin-bottom:10px; }
    .btn-outline { display:inline-block; margin-top:12px; padding:8px 16px; border:1px solid var(--primary); color:var(--primary); border-radius:999px; text-decoration:none; font-size:0.88rem; font-weight:600; }
    .timeline-item { border-left:2px solid var(--accent); padding:0 0 18px 16px; margin-left:8px; }
    .timeline-date { font-size:0.82rem; font-weight:700; color:var(--accent); }
    .gallery { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; }
    .gallery-img { width:100%; height:220px; object-fit:cover; border-radius:14px; }
    .qr-img { width:200px; height:200px; object-fit:contain; border-radius:12px; background:#fff; padding:8px; margin:10px auto; display:block; border:1px solid var(--border); }
    .gate { position:fixed; inset:0; background:var(--bg); z-index:99; display:flex; align-items:center; justify-content:center; padding:24px; transition:opacity .5s; }
    .gate-card { max-width:440px; width:100%; background:var(--card); border:2px solid var(--accent); border-radius:24px; padding:36px 24px; text-align:center; box-shadow:0 24px 60px rgba(0,0,0,.15); }
    .btn-primary { margin-top:20px; padding:12px 28px; border:none; border-radius:999px; background:var(--primary); color:#fff; font-weight:600; font-size:1rem; cursor:pointer; }
  </style>
</head>
<body>
  ${config.showEnvelopeGate ? `
  <div id="gate" class="gate">
    <div class="gate-card">
      <div class="muted" style="letter-spacing:2px;text-transform:uppercase;font-size:.8rem;">Thiệp Mời Thành Hôn</div>
      <div class="script">${escapeHtml(config.groomName)} &amp; ${escapeHtml(config.brideName)}</div>
      <p class="muted">${escapeHtml(config.lunarDateText)}</p>
      <button class="btn-primary" onclick="document.getElementById('gate').style.opacity='0';setTimeout(()=>document.getElementById('gate').remove(),450)">Mở Thiệp Mời</button>
    </div>
  </div>` : ''}
  <div class="wrap">
    <section class="hero">
      <div class="muted" style="letter-spacing:2.5px;text-transform:uppercase;font-size:.82rem;">Save The Date</div>
      <h1 class="script">${escapeHtml(config.groomName)} &amp; ${escapeHtml(config.brideName)}</h1>
      <p class="muted">${escapeHtml(config.heroGreeting)}</p>
      <p style="margin-top:8px;font-weight:600;color:var(--accent);">${escapeHtml(config.lunarDateText)}</p>
      <div class="countdown" id="cd">
        <div class="cd-box"><div class="cd-num" id="d">0</div><div class="muted">Ngày</div></div>
        <div class="cd-box"><div class="cd-num" id="h">0</div><div class="muted">Giờ</div></div>
        <div class="cd-box"><div class="cd-num" id="m">0</div><div class="muted">Phút</div></div>
        <div class="cd-box"><div class="cd-num" id="s">0</div><div class="muted">Giây</div></div>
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
        </div>
        <div class="card">
          <div class="badge">${escapeHtml(config.banks.bride.roleLabel)}</div>
          <img class="qr-img" src="${escapeHtml(brideQr)}" alt="QR Cô Dâu" />
          <p><strong>${escapeHtml(config.banks.bride.bankName)}</strong></p>
          <p>${escapeHtml(config.banks.bride.accountNumber)}</p>
          <p class="muted">${escapeHtml(config.banks.bride.accountHolder)}</p>
        </div>
      </div>
    </section>
  </div>
  <script>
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
