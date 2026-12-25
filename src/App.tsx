import { useEffect, useRef, useState } from 'react';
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
  buildShortInviteUrl,
  createCloudInvite,
  decodeInviteFromUrl,
  downloadStandaloneHtml,
  encodeInviteToUrl,
  fetchCloudInvite,
  fetchCloudWishes,
  fetchWishesFromWebhook,
  getGuestNameFromUrl,
  getInviteIdFromUrl,
  hasOversizedEmbeddedImages,
  postCloudRsvp,
  postCloudWish,
  postToWebhook,
} from './utils/share';

export function App() {
  const [cloudInviteId] = useState<string>(() => getInviteIdFromUrl());
  const [sharedInvite] = useState<WeddingConfig | null>(() => decodeInviteFromUrl());
  const [guestName] = useState<string>(() => getGuestNameFromUrl());
  const isGuestOnlyLink = Boolean(cloudInviteId || sharedInvite);

  const [config, setConfig] = useState<WeddingConfig>(() => sharedInvite ?? loadDraftConfig());
  const [loadingCloud, setLoadingCloud] = useState<boolean>(() => Boolean(cloudInviteId));
  const [cloudNotFound, setCloudNotFound] = useState<boolean>(false);
  const [savingLink, setSavingLink] = useState<boolean>(false);
  const publishedRef = useRef<{ snapshot: string; id: string } | null>(null);

  const [mode, setMode] = useState<'studio' | 'guest'>(() => (isGuestOnlyLink ? 'guest' : 'studio'));
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [wishes, setWishes] = useState<GuestWish[]>(() =>
    loadWishes(config.slug, !isGuestOnlyLink)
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
    if (!isGuestOnlyLink) {
      saveDraftConfig(config);
    }
  }, [config, isGuestOnlyLink]);

  useEffect(() => {
    if (!cloudInviteId) return;
    let cancelled = false;
    setLoadingCloud(true);
    Promise.all([fetchCloudInvite(cloudInviteId), fetchCloudWishes(cloudInviteId)]).then(
      ([remoteConfig, remoteWishes]) => {
        if (cancelled) return;
        if (!remoteConfig) {
          setCloudNotFound(true);
          setLoadingCloud(false);
          return;
        }
        setConfig(remoteConfig);
        if (remoteWishes) {
          setWishes(remoteWishes);
        }
        setCloudNotFound(false);
        setLoadingCloud(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [cloudInviteId]);

  useEffect(() => {
    if (cloudInviteId) return;
    setWishes(loadWishes(config.slug, !sharedInvite));
    setRsvps(loadRsvps(config.slug));
  }, [config.slug, sharedInvite, cloudInviteId]);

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

  const resolveShareUrl = async (
    targetGuest?: string
  ): Promise<{ url: string; isShort: boolean }> => {
    const snapshot = JSON.stringify(config);
    if (publishedRef.current && publishedRef.current.snapshot === snapshot) {
      return {
        url: buildShortInviteUrl(publishedRef.current.id, targetGuest),
        isShort: true,
      };
    }
    const id = await createCloudInvite(config);
    if (id) {
      publishedRef.current = { snapshot, id };
      return {
        url: buildShortInviteUrl(id, targetGuest),
        isShort: true,
      };
    }
    return {
      url: encodeInviteToUrl(config, targetGuest),
      isShort: false,
    };
  };

  const handleCopyShareLink = async () => {
    if (savingLink) return;
    setSavingLink(true);
    try {
      const { url, isShort } = await resolveShareUrl();
      const msg = isShort
        ? 'Đã tạo & copy link thiệp cưới siêu gọn!'
        : hasOversizedEmbeddedImages(config)
        ? 'Đã copy link! (Ảnh tải từ máy quá lớn nên đã giữ ảnh mẫu; hãy tải file HTML nếu muốn giữ ảnh gốc).'
        : 'Đã copy link thiệp cưới! Gửi ngay cho bạn bè.';
      await copyUrlToClipboard(url, msg);
    } finally {
      setSavingLink(false);
    }
  };

  const handleCopyGuestLink = async (name: string) => {
    if (savingLink) return;
    setSavingLink(true);
    try {
      const { url } = await resolveShareUrl(name);
      await copyUrlToClipboard(url, `Đã copy link mời riêng cho "${name}"!`);
    } finally {
      setSavingLink(false);
    }
  };

  const handleAddWish = (name: string, message: string) => {
    const localUpdated = addWish(config.slug, name, message);
    setWishes(localUpdated);
    if (cloudInviteId) {
      void postCloudWish(cloudInviteId, name, message).then((serverWishes) => {
        if (serverWishes) {
          setWishes(serverWishes);
        }
      });
    }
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
    if (cloudInviteId) {
      void postCloudRsvp(cloudInviteId, entry);
    }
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

  if (loadingCloud) {
    return (
      <div className="inv-root theme-classic-crimson" style={{ display: 'grid', placeItems: 'center' }}>
        <div className="inv-card" style={{ maxWidth: 420, textAlign: 'center' }}>
          <div className="inv-kicker">Thiệp Cưới Studio</div>
          <p style={{ color: 'var(--inv-muted)', marginTop: 8 }}>Đang mở thiệp mời...</p>
        </div>
      </div>
    );
  }

  if (cloudNotFound) {
    return (
      <div className="inv-root theme-classic-crimson" style={{ display: 'grid', placeItems: 'center' }}>
        <div className="inv-card" style={{ maxWidth: 460, textAlign: 'center' }}>
          <div className="inv-kicker">Không tìm thấy thiệp</div>
          <p style={{ color: 'var(--inv-muted)', marginTop: 10 }}>
            Link thiệp cưới này không tồn tại hoặc đã bị xóa.
          </p>
          <a
            href={window.location.pathname}
            className="inv-btn"
            style={{ marginTop: 18, textDecoration: 'none' }}
          >
            <Heart size={15} /> Tự tạo thiệp cưới mới
          </a>
        </div>
      </div>
    );
  }

  if (mode === 'guest') {
    return (
      <>
        <div className="guest-topbar">
          {!isGuestOnlyLink ? (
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

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCopyShareLink}
            disabled={savingLink}
          >
            <Link2 size={15} /> {savingLink ? 'Đang tạo link...' : 'Copy Link Chia Sẻ'}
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
