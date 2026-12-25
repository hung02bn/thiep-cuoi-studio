import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  Copy,
  Gift,
  Heart,
  MapPin,
  MessageSquareHeart,
  Music,
  Send,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { GuestWish, RsvpEntry, WeddingConfig } from '../types/wedding';
import { downloadIcsFile, getGoogleCalendarUrl, getVietQrUrl } from '../utils/share';

interface InvitationViewProps {
  config: WeddingConfig;
  wishes: GuestWish[];
  guestName?: string;
  onAddWish: (name: string, message: string) => void;
  onAddRsvp: (entry: Omit<RsvpEntry, 'id' | 'createdAt'>) => void;
  isPreview?: boolean;
}

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function calcCountdown(isoDate: string): CountdownState {
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = Math.max(0, target - Date.now());
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

export const InvitationView: React.FC<InvitationViewProps> = ({
  config,
  wishes,
  guestName = '',
  onAddWish,
  onAddRsvp,
  isPreview = false,
}) => {
  const [gateOpen, setGateOpen] = useState<boolean>(!config.showEnvelopeGate || isPreview);
  const [countdown, setCountdown] = useState<CountdownState>(() => calcCountdown(config.weddingDateIso));
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // RSVP form state
  const [rsvpName, setRsvpName] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');
  const [rsvpSide, setRsvpSide] = useState<RsvpEntry['side']>('ban-chung');
  const [rsvpAttending, setRsvpAttending] = useState<RsvpEntry['attending']>('yes');
  const [rsvpGuests, setRsvpGuests] = useState(1);
  const [rsvpNote, setRsvpNote] = useState('');
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  // Wish form state
  const [wishName, setWishName] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [wishSubmitted, setWishSubmitted] = useState(false);

  useEffect(() => {
    setGateOpen(!config.showEnvelopeGate || isPreview);
  }, [config.showEnvelopeGate, isPreview]);

  useEffect(() => {
    setCountdown(calcCountdown(config.weddingDateIso));
    const timer = window.setInterval(() => {
      setCountdown(calcCountdown(config.weddingDateIso));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.weddingDateIso]);

  useEffect(() => {
    if (!config.musicEnabled || !config.musicUrl.trim()) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
    }
  }, [config.musicEnabled, config.musicUrl]);

  const handleOpenGate = () => {
    setGateOpen(true);
    if (config.musicEnabled && config.musicUrl.trim() && audioRef.current) {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    }
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleCopyAccount = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleRsvpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rsvpName.trim()) return;
    onAddRsvp({
      name: rsvpName.trim(),
      phone: rsvpPhone.trim(),
      side: rsvpSide,
      attending: rsvpAttending,
      guestsCount: rsvpAttending === 'yes' ? Math.max(1, rsvpGuests) : 0,
      note: rsvpNote.trim(),
    });
    setRsvpName('');
    setRsvpPhone('');
    setRsvpNote('');
    setRsvpSubmitted(true);
    window.setTimeout(() => setRsvpSubmitted(false), 3000);
  };

  const handleWishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishName.trim() || !wishMsg.trim()) return;
    onAddWish(wishName, wishMsg);
    setWishName('');
    setWishMsg('');
    setWishSubmitted(true);
    window.setTimeout(() => setWishSubmitted(false), 3000);
  };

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

  const hasMusic = Boolean(config.musicEnabled && config.musicUrl.trim() && !isPreview);

  return (
    <div className={`inv-root theme-${config.theme}`}>
      {hasMusic && (
        <>
          <audio ref={audioRef} src={config.musicUrl} loop preload="none" />
          <button
            type="button"
            className="music-fab"
            onClick={toggleMusic}
            aria-label={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
          >
            {isPlaying ? <Volume2 size={15} /> : <Music size={15} />}
            {isPlaying ? 'Đang phát nhạc' : 'Bật nhạc'}
          </button>
        </>
      )}
      {config.showFallingPetals && !isPreview && (
        <div className="petals-layer" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className="petal"
              style={{
                left: `${(i * 8.5 + 4) % 98}%`,
                animationDuration: `${7 + (i % 5) * 2}s`,
                animationDelay: `${(i % 4) * 1.2}s`,
              }}
            />
          ))}
        </div>
      )}

      {!gateOpen && (
        <div className="inv-gate">
          <div className="inv-gate-inner">
            <div className="wax-seal">
              <Heart size={28} />
            </div>
            <div className="inv-kicker">Thiệp Mời Thành Hôn</div>
            {guestName && (
              <div className="inv-guest-banner">Trân trọng kính mời: {guestName}</div>
            )}
            <div className="inv-script">
              {config.groomName} &amp; {config.brideName}
            </div>
            <p style={{ color: 'var(--inv-muted)', fontSize: '0.92rem', marginTop: '6px' }}>
              {config.lunarDateText}
            </p>
            <button
              type="button"
              className="inv-btn"
              style={{ marginTop: '22px' }}
              onClick={handleOpenGate}
            >
              <Sparkles size={16} /> Mở Thiệp Mời
            </button>
          </div>
        </div>
      )}

      <div className="inv-container">
        {/* Hero Card */}
        <section className="inv-card inv-hero">
          <div className="inv-kicker">Save The Date</div>
          {guestName && (
            <div className="inv-guest-banner">Trân trọng kính mời: {guestName}</div>
          )}
          <h1 className="inv-script">
            {config.groomName} &amp; {config.brideName}
          </h1>
          <p style={{ color: 'var(--inv-muted)', maxWidth: 560, margin: '0 auto' }}>
            {config.heroGreeting}
          </p>
          <p style={{ color: 'var(--inv-accent)', fontWeight: 600, marginTop: 8 }}>
            {config.lunarDateText}
          </p>

          <div className="inv-countdown">
            <div className="inv-cd-box">
              <div className="inv-cd-val">{countdown.days}</div>
              <div className="inv-cd-lbl">Ngày</div>
            </div>
            <div className="inv-cd-box">
              <div className="inv-cd-val">{countdown.hours}</div>
              <div className="inv-cd-lbl">Giờ</div>
            </div>
            <div className="inv-cd-box">
              <div className="inv-cd-val">{countdown.minutes}</div>
              <div className="inv-cd-lbl">Phút</div>
            </div>
            <div className="inv-cd-box">
              <div className="inv-cd-val">{countdown.seconds}</div>
              <div className="inv-cd-lbl">Giây</div>
            </div>
          </div>

          <div className="inv-cal-actions">
            <a
              className="inv-btn-outline"
              style={{ marginTop: 0 }}
              href={getGoogleCalendarUrl(config)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <CalendarPlus size={14} /> Thêm vào Google Calendar
            </a>
            <button
              type="button"
              className="inv-btn-outline"
              style={{ marginTop: 0 }}
              onClick={() => downloadIcsFile(config)}
            >
              <Calendar size={14} /> Tải lịch (.ics)
            </button>
          </div>

          {config.heroImage && (
            <img
              src={config.heroImage}
              alt={`${config.groomName} & ${config.brideName}`}
              className="inv-hero-photo"
            />
          )}

          <p
            style={{
              color: 'var(--inv-muted)',
              fontStyle: 'italic',
              fontSize: '0.94rem',
              maxWidth: 620,
              margin: '0 auto',
            }}
          >
            {config.heroQuote}
          </p>
        </section>

        {/* Family Section */}
        <section className="inv-card">
          <h2 className="inv-sec-title">Gia Đình Hai Bên</h2>
          <div className="inv-grid-2">
            <div className="inv-subcard">
              <span className="inv-pill">Nhà Trai</span>
              <p style={{ fontWeight: 600 }}>{config.groomFather}</p>
              <p style={{ fontWeight: 600 }}>{config.groomMother}</p>
              <p style={{ color: 'var(--inv-muted)', fontSize: '0.88rem', marginTop: 8 }}>
                {config.groomAddress}
              </p>
            </div>
            <div className="inv-subcard">
              <span className="inv-pill">Nhà Gái</span>
              <p style={{ fontWeight: 600 }}>{config.brideFather}</p>
              <p style={{ fontWeight: 600 }}>{config.brideMother}</p>
              <p style={{ color: 'var(--inv-muted)', fontSize: '0.88rem', marginTop: 8 }}>
                {config.brideAddress}
              </p>
            </div>
          </div>
        </section>

        {/* Events Schedule */}
        {config.events.length > 0 && (
          <section className="inv-card">
            <h2 className="inv-sec-title">Thời Gian &amp; Địa Điểm</h2>
            <div className="inv-grid-2">
              {config.events.map((ev) => (
                <div key={ev.id} className="inv-subcard">
                  <span className="inv-pill">
                    <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {ev.dateTime}
                  </span>
                  <h3 className="inv-serif" style={{ fontSize: '1.15rem', marginBottom: 6 }}>
                    {ev.title}
                  </h3>
                  <p style={{ fontWeight: 600, fontSize: '0.94rem' }}>{ev.venueName}</p>
                  <p style={{ color: 'var(--inv-muted)', fontSize: '0.86rem', marginTop: 4 }}>
                    {ev.address}
                  </p>
                  {ev.mapUrl && (
                    <a
                      className="inv-btn-outline"
                      href={ev.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MapPin size={14} /> Chỉ đường Google Maps
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Love Story */}
        {config.story.length > 0 && (
          <section className="inv-card">
            <h2 className="inv-sec-title">Chuyện Tình Yêu</h2>
            <div className="inv-timeline">
              {config.story.map((st) => (
                <div key={st.id} className="inv-tl-item">
                  <div className="inv-tl-date">{st.date}</div>
                  <h4 style={{ fontSize: '1.05rem', margin: '2px 0 4px' }}>{st.title}</h4>
                  <p style={{ color: 'var(--inv-muted)', fontSize: '0.9rem' }}>{st.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Photo Gallery */}
        {config.galleryImages.length > 0 && (
          <section className="inv-card">
            <h2 className="inv-sec-title">Album Ảnh Cưới</h2>
            <div className="inv-gallery">
              {config.galleryImages.map((imgUrl, idx) => (
                <img
                  key={`${imgUrl}-${idx}`}
                  src={imgUrl}
                  alt={`Ảnh cưới ${idx + 1}`}
                  className="inv-gallery-img"
                  loading="lazy"
                  onClick={() => setLightboxUrl(imgUrl)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Gift Box / VietQR */}
        <section className="inv-card">
          <h2 className="inv-sec-title">
            <Gift size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Hộp Mừng Cưới
          </h2>
          <p
            style={{
              textAlign: 'center',
              color: 'var(--inv-muted)',
              fontSize: '0.9rem',
              marginBottom: 16,
            }}
          >
            Sự hiện diện của Quý khách là món quà quý giá nhất. Nếu ở xa không thể tham dự, Quý khách
            có thể gửi lời chúc phúc qua mã VietQR bên dưới.
          </p>
          <div className="inv-grid-2">
            {[
              { key: 'groom', bank: config.banks.groom, qr: groomQr },
              { key: 'bride', bank: config.banks.bride, qr: brideQr },
            ].map(({ key, bank, qr }) => (
              <div key={key} className="inv-subcard">
                <span className="inv-pill">{bank.roleLabel}</span>
                <img src={qr} alt={bank.roleLabel} className="inv-qr" />
                <p style={{ fontWeight: 700, fontSize: '0.95rem' }}>{bank.bankName}</p>
                <p style={{ fontSize: '0.95rem', letterSpacing: 0.5 }}>{bank.accountNumber}</p>
                <p style={{ color: 'var(--inv-muted)', fontSize: '0.84rem' }}>
                  {bank.accountHolder}
                </p>
                <button
                  type="button"
                  className="inv-btn-outline"
                  onClick={() => handleCopyAccount(key, bank.accountNumber)}
                >
                  {copiedKey === key ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === key ? 'Đã copy STK' : 'Copy Số Tài Khoản'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* RSVP & Guestbook */}
        <section className="inv-card">
          <div className="inv-grid-2">
            <div>
              <h3 className="inv-sec-title" style={{ fontSize: '1.35rem', marginBottom: 12 }}>
                <Users size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Xác Nhận Tham Dự (RSVP)
              </h3>
              <form className="inv-form" onSubmit={handleRsvpSubmit}>
                <input
                  className="inv-input"
                  placeholder="Họ và tên của bạn *"
                  value={rsvpName}
                  onChange={(e) => setRsvpName(e.target.value)}
                  required
                />
                <input
                  className="inv-input"
                  placeholder="Số điện thoại (tùy chọn)"
                  value={rsvpPhone}
                  onChange={(e) => setRsvpPhone(e.target.value)}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <select
                    className="inv-input"
                    value={rsvpSide}
                    onChange={(e) => setRsvpSide(e.target.value as RsvpEntry['side'])}
                  >
                    <option value="nha-trai">Khách Nhà Trai</option>
                    <option value="nha-gai">Khách Nhà Gái</option>
                    <option value="ban-chung">Bạn chung</option>
                  </select>
                  <select
                    className="inv-input"
                    value={rsvpAttending}
                    onChange={(e) => setRsvpAttending(e.target.value as RsvpEntry['attending'])}
                  >
                    <option value="yes">Sẽ tham dự</option>
                    <option value="no">Rất tiếc bận</option>
                  </select>
                </div>
                {rsvpAttending === 'yes' && (
                  <input
                    type="number"
                    min={1}
                    max={10}
                    className="inv-input"
                    value={rsvpGuests}
                    onChange={(e) => setRsvpGuests(Number(e.target.value) || 1)}
                    placeholder="Số người đi cùng"
                  />
                )}
                <input
                  className="inv-input"
                  placeholder="Ghi chú (ăn chay, đón khách...)"
                  value={rsvpNote}
                  onChange={(e) => setRsvpNote(e.target.value)}
                />
                <button type="submit" className="inv-btn">
                  <Send size={15} /> {rsvpSubmitted ? 'Đã ghi nhận RSVP!' : 'Gửi Xác Nhận'}
                </button>
              </form>
            </div>

            <div>
              <h3 className="inv-sec-title" style={{ fontSize: '1.35rem', marginBottom: 12 }}>
                <MessageSquareHeart size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Sổ Lưu Bút Chúc Phúc
              </h3>
              <form className="inv-form" onSubmit={handleWishSubmit}>
                <input
                  className="inv-input"
                  placeholder="Tên của bạn *"
                  value={wishName}
                  onChange={(e) => setWishName(e.target.value)}
                  required
                />
                <textarea
                  rows={2}
                  className="inv-input"
                  placeholder="Gửi lời chúc tốt đẹp đến cô dâu & chú rể *"
                  value={wishMsg}
                  onChange={(e) => setWishMsg(e.target.value)}
                  required
                />
                <button type="submit" className="inv-btn">
                  <Heart size={15} /> {wishSubmitted ? 'Đã gửi lời chúc!' : 'Gửi Lời Chúc'}
                </button>
              </form>

              <div className="inv-wish-list">
                {wishes.length === 0 ? (
                  <div
                    className="inv-wish-item"
                    style={{ color: 'var(--inv-muted)', fontSize: '0.86rem', textAlign: 'center' }}
                  >
                    Hãy là người đầu tiên gửi lời chúc phúc đến {config.groomName} &amp;{' '}
                    {config.brideName}!
                  </div>
                ) : (
                  wishes.map((w) => (
                    <div key={w.id} className="inv-wish-item">
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--inv-primary)' }}>
                        {w.name}
                      </div>
                      <div style={{ fontSize: '0.86rem', marginTop: 2 }}>{w.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {lightboxUrl && (
        <div className="lightbox" onClick={() => setLightboxUrl(null)}>
          <button
            type="button"
            aria-label="Đóng ảnh"
            onClick={() => setLightboxUrl(null)}
            style={{
              position: 'fixed',
              top: 18,
              right: 18,
              background: '#fff',
              border: 'none',
              borderRadius: '50%',
              width: 36,
              height: 36,
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
          <img src={lightboxUrl} alt="Ảnh phóng to" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
};
