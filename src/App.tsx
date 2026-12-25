import { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Heart,
  Link2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { InvitationView } from './components/InvitationView';
import { StudioEditor } from './components/StudioEditor';
import {
  addRsvp,
  addWish,
  clearGuestData,
  loadDraftConfig,
  loadRsvps,
  loadWishes,
  resetDraftConfig,
  saveDraftConfig,
} from './services/storage';
import { DEFAULT_WISHES, GuestWish, RsvpEntry, THEMES, WeddingConfig } from './types/wedding';
import {
  decodeInviteFromUrl,
  downloadStandaloneHtml,
  encodeInviteToUrl,
  fetchWishesFromWebhook,
  getGuestNameFromUrl,
  hasOversizedEmbeddedImages,
  postToWebhook,
} from './utils/share';

export function App() {
  const [sharedInvite] = useState<WeddingConfig | null>(() => decodeInviteFromUrl());
  const [guestName] = useState<string>(() => getGuestNameFromUrl());
  const [config, setConfig] = useState<WeddingConfig>(() => sharedInvite ?? loadDraftConfig());
  const [mode, setMode] = useState<'studio' | 'guest'>(() => (sharedInvite ? 'guest' : 'studio'));
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [wishes, setWishes] = useState<GuestWish[]>(() =>
    loadWishes(config.slug, !sharedInvite)
  );
  const [rsvps, setRsvps] = useState<RsvpEntry[]>(() => loadRsvps(config.slug));
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.title =
      mode === 'guest'
        ? `Thiệp Cưới — ${config.groomName} & ${config.brideName}`
        : 'Thiệp Cưới Studio — Thiết Kế & Chia Sẻ Thiệp Cưới Trực Tuyến';
  }, [mode, config.groomName, config.brideName]);

  useEffect(() => {
    if (!sharedInvite) {
      saveDraftConfig(config);
    }
  }, [config, sharedInvite]);

  useEffect(() => {
    setWishes(loadWishes(config.slug, !sharedInvite));
    setRsvps(loadRsvps(config.slug));
  }, [config.slug, sharedInvite]);

  useEffect(() => {
    const url = config.webhookUrl.trim();
    if (!url) return;
    let cancelled = false;
    fetchWishesFromWebhook(url, config.slug).then((remote) => {
      if (cancelled || !remote || remote.length === 0) return;
      setWishes((prev) => {
        const defaultKeys = new Set(DEFAULT_WISHES.map((w) => `${w.name}|${w.message}`));
        const remoteKeys = new Set(remote.map((w) => `${w.name}|${w.message}`));
        const localOnly = prev.filter((w) => {
          const key = `${w.name}|${w.message}`;
          return !defaultKeys.has(key) && !remoteKeys.has(key);
        });
        return [...localOnly, ...remote];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [config.webhookUrl, config.slug]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const copyUrlToClipboard = async (shareUrl: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(successMsg);
    } catch {
      window.prompt('Copy link thiệp cưới bên dưới:', shareUrl);
    }
  };

  const handleCopyShareLink = async () => {
    const shareUrl = encodeInviteToUrl(config);
    const msg = hasOversizedEmbeddedImages(config)
      ? 'Đã copy link! (Ảnh tải từ máy quá lớn nên đã giữ ảnh mẫu; hãy tải file HTML nếu muốn giữ ảnh gốc).'
      : 'Đã copy link thiệp cưới! Gửi ngay cho bạn bè.';
    await copyUrlToClipboard(shareUrl, msg);
  };

  const handleCopyGuestLink = async (name: string) => {
    const shareUrl = encodeInviteToUrl(config, name);
    await copyUrlToClipboard(shareUrl, `Đã copy link mời riêng cho "${name}"!`);
  };

  const handleAddWish = (name: string, message: string) => {
    setWishes(addWish(config.slug, name, message));
    if (config.webhookUrl.trim()) {
      void postToWebhook(config.webhookUrl, {
        type: 'wish',
        slug: config.slug,
        couple: `${config.groomName} & ${config.brideName}`,
        name,
        message,
        createdAt: new Date().toISOString(),
      });
    }
  };

  const handleAddRsvp = (entry: Omit<RsvpEntry, 'id' | 'createdAt'>) => {
    setRsvps(addRsvp(config.slug, entry));
    if (config.webhookUrl.trim()) {
      void postToWebhook(config.webhookUrl, {
        type: 'rsvp',
        slug: config.slug,
        couple: `${config.groomName} & ${config.brideName}`,
        ...entry,
        createdAt: new Date().toISOString(),
      });
    }
  };

  if (mode === 'guest') {
    return (
      <>
        <div className="guest-topbar">
          {!sharedInvite ? (
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => setMode('studio')}
            >
              <Edit3 size={15} /> Quay lại Chỉnh sửa
            </button>
          ) : (
            <a
              href={window.location.pathname}
              className="btn btn-accent"
              style={{ textDecoration: 'none' }}
            >
              <Heart size={15} /> Tạo thiệp của riêng bạn
            </a>
          )}
        </div>
        <InvitationView
          config={config}
          wishes={wishes}
          guestName={guestName}
          onAddWish={handleAddWish}
          onAddRsvp={handleAddRsvp}
        />
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <div className="studio-shell">
      <header className="studio-topbar">
        <div className="brand-lockup">
          <div className="brand-icon">
            <Heart size={18} />
          </div>
          <div>
            <div className="brand-title">Thiệp Cưới Studio</div>
            <div className="brand-sub">Tự thiết kế, tạo mã VietQR &amp; xuất link gửi khách</div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="theme-pills" title="Đổi nhanh giao diện">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                title={t.name}
                aria-label={t.name}
                className={`theme-dot ${config.theme === t.id ? 'active' : ''}`}
                style={{ background: t.primary }}
                onClick={() => setConfig({ ...config, theme: t.id })}
              />
            ))}
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setDevice(device === 'desktop' ? 'mobile' : 'desktop')}
            title="Chuyển xem Desktop / Điện thoại"
          >
            {device === 'desktop' ? <Smartphone size={15} /> : <Monitor size={15} />}
            {device === 'desktop' ? 'Mobile' : 'Desktop'}
          </button>

          <button type="button" className="btn" onClick={() => setMode('guest')}>
            <Eye size={15} /> Xem chế độ Khách
          </button>

          <button type="button" className="btn btn-primary" onClick={handleCopyShareLink}>
            <Link2 size={15} /> Copy Link Chia Sẻ
          </button>

          <button
            type="button"
            className="btn btn-accent"
            onClick={() => {
              downloadStandaloneHtml(config);
              showToast('Đã tải xuống file thiệp cưới HTML!');
            }}
          >
            <Download size={15} /> Tải file HTML
          </button>
        </div>
      </header>

      <main className="studio-workspace">
        <StudioEditor
          config={config}
          wishes={wishes}
          rsvps={rsvps}
          onChange={setConfig}
          onReset={() => {
            setConfig(resetDraftConfig());
            showToast('Đã khôi phục dữ liệu mẫu');
          }}
          onClearGuests={() => {
            clearGuestData(config.slug);
            setWishes(loadWishes(config.slug, !sharedInvite));
            setRsvps([]);
            showToast('Đã xóa dữ liệu khách thử nghiệm');
          }}
          onCopyGuestLink={handleCopyGuestLink}
          onNotify={showToast}
        />

        <section className="preview-pane">
          <div className={`preview-frame ${device}`}>
            <InvitationView
              config={config}
              wishes={wishes}
              guestName={guestName}
              onAddWish={handleAddWish}
              onAddRsvp={handleAddRsvp}
              isPreview
            />
          </div>
        </section>
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
