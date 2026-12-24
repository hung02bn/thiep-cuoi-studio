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
import { GuestWish, RsvpEntry, THEMES, WeddingConfig } from './types/wedding';
import {
  decodeInviteFromUrl,
  downloadStandaloneHtml,
  encodeInviteToUrl,
} from './utils/share';

export function App() {
  const [sharedInvite] = useState<WeddingConfig | null>(() => decodeInviteFromUrl());
  const [config, setConfig] = useState<WeddingConfig>(() => sharedInvite ?? loadDraftConfig());
  const [mode, setMode] = useState<'studio' | 'guest'>(() => (sharedInvite ? 'guest' : 'studio'));
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [wishes, setWishes] = useState<GuestWish[]>(() => loadWishes(config.slug));
  const [rsvps, setRsvps] = useState<RsvpEntry[]>(() => loadRsvps(config.slug));
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!sharedInvite) {
      saveDraftConfig(config);
    }
  }, [config, sharedInvite]);

  useEffect(() => {
    setWishes(loadWishes(config.slug));
    setRsvps(loadRsvps(config.slug));
  }, [config.slug]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = encodeInviteToUrl(config);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Đã copy link thiệp cưới! Gửi ngay cho bạn bè.');
    } catch {
      window.prompt('Copy link thiệp cưới bên dưới:', shareUrl);
    }
  };

  const handleAddWish = (name: string, message: string) => {
    setWishes(addWish(config.slug, name, message));
  };

  const handleAddRsvp = (entry: Omit<RsvpEntry, 'id' | 'createdAt'>) => {
    setRsvps(addRsvp(config.slug, entry));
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
            setWishes(loadWishes(config.slug));
            setRsvps([]);
            showToast('Đã xóa dữ liệu khách thử nghiệm');
          }}
        />

        <section className="preview-pane">
          <div className={`preview-frame ${device}`}>
            <InvitationView
              config={config}
              wishes={wishes}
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
