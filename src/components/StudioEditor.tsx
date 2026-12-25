import React, { useState } from 'react';
import {
  Calendar,
  CreditCard,
  Download,
  Heart,
  Image as ImageIcon,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import {
  GuestWish,
  RsvpEntry,
  SIDE_LABELS,
  THEMES,
  VIETNAM_BANKS,
  WeddingConfig,
} from '../types/wedding';
import {
  exportRsvpsToCsv,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  hasOversizedEmbeddedImages,
  slugifyCouple,
} from '../utils/share';

interface StudioEditorProps {
  config: WeddingConfig;
  wishes: GuestWish[];
  rsvps: RsvpEntry[];
  onChange: (next: WeddingConfig) => void;
  onReset: () => void;
  onClearGuests: () => void;
  onCopyGuestLink: (guestName: string) => void;
  onNotify?: (msg: string) => void;
}

type EditorTab = 'general' | 'family' | 'story' | 'gift' | 'guests';

async function compressImageFile(file: File, maxWidth = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const StudioEditor: React.FC<StudioEditorProps> = ({
  config,
  wishes,
  rsvps,
  onChange,
  onReset,
  onClearGuests,
  onCopyGuestLink,
  onNotify,
}) => {
  const [tab, setTab] = useState<EditorTab>('general');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [inviteGuestName, setInviteGuestName] = useState('');

  const updateNames = (groomName: string, brideName: string) => {
    onChange({
      ...config,
      groomName,
      brideName,
      slug: slugifyCouple(groomName, brideName),
    });
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 1100);
    onChange({ ...config, heroImage: dataUrl });
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const urls = await Promise.all(files.map((f) => compressImageFile(f, 900)));
    onChange({ ...config, galleryImages: [...config.galleryImages, ...urls] });
  };

  return (
    <aside className="editor-pane">
      <div className="editor-tabs">
        <button
          type="button"
          className={`editor-tab ${tab === 'general' ? 'active' : ''}`}
          onClick={() => setTab('general')}
        >
          <Heart size={14} /> Thông tin
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'family' ? 'active' : ''}`}
          onClick={() => setTab('family')}
        >
          <Calendar size={14} /> Hai họ &amp; Tiệc
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'story' ? 'active' : ''}`}
          onClick={() => setTab('story')}
        >
          <ImageIcon size={14} /> Chuyện &amp; Ảnh
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'gift' ? 'active' : ''}`}
          onClick={() => setTab('gift')}
        >
          <CreditCard size={14} /> Mừng cưới QR
        </button>
        <button
          type="button"
          className={`editor-tab ${tab === 'guests' ? 'active' : ''}`}
          onClick={() => setTab('guests')}
        >
          <Users size={14} /> Khách ({rsvps.length})
        </button>
      </div>

      <div className="editor-body">
        {tab === 'general' && (
          <>
            <div className="field-group">
              <span className="field-label">Chọn mẫu giao diện</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ ...config, theme: t.id })}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: config.theme === t.id ? `2px solid ${t.primary}` : '1px solid #cbd5e1',
                      background: t.bg,
                      color: t.id === 'midnight-gold' ? '#f8fafc' : '#0f172a',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{t.name}</div>
                    <div style={{ fontSize: '0.7rem', opacity: 0.75 }}>{t.subtitle}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-row">
              <div className="field-group">
                <label className="field-label">Tên Chú Rể</label>
                <input
                  className="field-input"
                  value={config.groomName}
                  onChange={(e) => updateNames(e.target.value, config.brideName)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Tên Cô Dâu</label>
                <input
                  className="field-input"
                  value={config.brideName}
                  onChange={(e) => updateNames(config.groomName, e.target.value)}
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field-group">
                <label className="field-label">Ngày giờ cưới (Đếm ngược)</label>
                <input
                  type="datetime-local"
                  className="field-input"
                  value={config.weddingDateIso}
                  onChange={(e) => onChange({ ...config, weddingDateIso: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Ngày Âm lịch hiển thị</label>
                <input
                  className="field-input"
                  value={config.lunarDateText}
                  onChange={(e) => onChange({ ...config, lunarDateText: e.target.value })}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">Lời mời đầu thiệp</label>
              <input
                className="field-input"
                value={config.heroGreeting}
                onChange={(e) => onChange({ ...config, heroGreeting: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Câu trích dẫn / Cảm ơn</label>
              <textarea
                rows={2}
                className="field-textarea"
                value={config.heroQuote}
                onChange={(e) => onChange({ ...config, heroQuote: e.target.value })}
              />
            </div>

            <label className="toggle-row">
              <span>Hiển thị phong bì mở thiệp (khi khách mở link)</span>
              <input
                type="checkbox"
                checked={config.showEnvelopeGate}
                onChange={(e) => onChange({ ...config, showEnvelopeGate: e.target.checked })}
              />
            </label>

            <label className="toggle-row">
              <span>Hiệu ứng cánh hoa rơi nhẹ</span>
              <input
                type="checkbox"
                checked={config.showFallingPetals}
                onChange={(e) => onChange({ ...config, showFallingPetals: e.target.checked })}
              />
            </label>

            <label className="toggle-row">
              <span>Nhạc nền thiệp cưới (phát khi mở thiệp)</span>
              <input
                type="checkbox"
                checked={config.musicEnabled}
                onChange={(e) => onChange({ ...config, musicEnabled: e.target.checked })}
              />
            </label>

            {config.musicEnabled && (
              <div className="field-group">
                <label className="field-label">Link file nhạc MP3 trực tiếp</label>
                <input
                  className="field-input"
                  placeholder="https://example.com/wedding-song.mp3"
                  value={config.musicUrl}
                  onChange={(e) => onChange({ ...config, musicUrl: e.target.value })}
                />
              </div>
            )}

            <button type="button" className="btn btn-sm" onClick={onReset}>
              <RotateCcw size={14} /> Khôi phục dữ liệu mẫu
            </button>
          </>
        )}

        {tab === 'family' && (
          <>
            <div className="editor-card">
              <div className="editor-card-head">Thông tin Nhà Trai</div>
              <div className="field-row">
                <input
                  className="field-input"
                  placeholder="Tên Bố"
                  value={config.groomFather}
                  onChange={(e) => onChange({ ...config, groomFather: e.target.value })}
                />
                <input
                  className="field-input"
                  placeholder="Tên Mẹ"
                  value={config.groomMother}
                  onChange={(e) => onChange({ ...config, groomMother: e.target.value })}
                />
              </div>
              <input
                className="field-input"
                placeholder="Địa chỉ Nhà Trai"
                value={config.groomAddress}
                onChange={(e) => onChange({ ...config, groomAddress: e.target.value })}
              />
            </div>

            <div className="editor-card">
              <div className="editor-card-head">Thông tin Nhà Gái</div>
              <div className="field-row">
                <input
                  className="field-input"
                  placeholder="Tên Bố"
                  value={config.brideFather}
                  onChange={(e) => onChange({ ...config, brideFather: e.target.value })}
                />
                <input
                  className="field-input"
                  placeholder="Tên Mẹ"
                  value={config.brideMother}
                  onChange={(e) => onChange({ ...config, brideMother: e.target.value })}
                />
              </div>
              <input
                className="field-input"
                placeholder="Địa chỉ Nhà Gái"
                value={config.brideAddress}
                onChange={(e) => onChange({ ...config, brideAddress: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="field-label">Lịch trình sự kiện ({config.events.length})</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  onChange({
                    ...config,
                    events: [
                      ...config.events,
                      {
                        id: `ev-${Date.now()}`,
                        title: 'Tiệc Cưới Thân Mật',
                        dateTime: '18:00 • Thứ Bảy',
                        venueName: 'Nhà hàng Tiệc cưới',
                        address: 'Địa chỉ cụ thể',
                        mapUrl: 'https://maps.google.com',
                      },
                    ],
                  })
                }
              >
                <Plus size={14} /> Thêm sự kiện
              </button>
            </div>

            {config.events.map((ev, idx) => (
              <div key={ev.id} className="editor-card">
                <div className="editor-card-head">
                  <span>Sự kiện #{idx + 1}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onChange({ ...config, events: config.events.filter((x) => x.id !== ev.id) })
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <input
                  className="field-input"
                  placeholder="Tên lễ / tiệc"
                  value={ev.title}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      events: config.events.map((x) =>
                        x.id === ev.id ? { ...x, title: e.target.value } : x
                      ),
                    })
                  }
                />
                <input
                  className="field-input"
                  placeholder="Thời gian"
                  value={ev.dateTime}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      events: config.events.map((x) =>
                        x.id === ev.id ? { ...x, dateTime: e.target.value } : x
                      ),
                    })
                  }
                />
                <input
                  className="field-input"
                  placeholder="Tên địa điểm"
                  value={ev.venueName}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      events: config.events.map((x) =>
                        x.id === ev.id ? { ...x, venueName: e.target.value } : x
                      ),
                    })
                  }
                />
                <input
                  className="field-input"
                  placeholder="Địa chỉ"
                  value={ev.address}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      events: config.events.map((x) =>
                        x.id === ev.id ? { ...x, address: e.target.value } : x
                      ),
                    })
                  }
                />
                <input
                  className="field-input"
                  placeholder="Link Google Maps"
                  value={ev.mapUrl}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      events: config.events.map((x) =>
                        x.id === ev.id ? { ...x, mapUrl: e.target.value } : x
                      ),
                    })
                  }
                />
              </div>
            ))}
          </>
        )}

        {tab === 'story' && (
          <>
            {hasOversizedEmbeddedImages(config) && (
              <div className="editor-warning">
                <strong>Lưu ý ảnh tải từ máy:</strong> Ảnh dung lượng lớn sẽ không nhúng vào URL
                khi dùng <em>Copy Link Chia Sẻ</em>. Hãy dùng nút <strong>Tải file HTML</strong>{' '}
                hoặc dán link ảnh công khai (Imgur, Cloudinary, Google Drive...) để chia sẻ qua link.
              </div>
            )}
            <div className="editor-card">
              <div className="editor-card-head">Ảnh bìa chính (Hero)</div>
              <input
                className="field-input"
                placeholder="Dán link ảnh..."
                value={config.heroImage.startsWith('data:') ? '(Đã tải ảnh từ máy)' : config.heroImage}
                onChange={(e) => onChange({ ...config, heroImage: e.target.value })}
              />
              <label className="btn btn-sm" style={{ width: 'fit-content' }}>
                Tải ảnh từ máy
                <input type="file" accept="image/*" hidden onChange={handleHeroUpload} />
              </label>
            </div>

            <div className="editor-card">
              <div className="editor-card-head">Album Ảnh Cưới ({config.galleryImages.length})</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="field-input"
                  placeholder="Dán URL ảnh mới..."
                  value={newPhotoUrl}
                  onChange={(e) => setNewPhotoUrl(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    if (!newPhotoUrl.trim()) return;
                    onChange({
                      ...config,
                      galleryImages: [...config.galleryImages, newPhotoUrl.trim()],
                    });
                    setNewPhotoUrl('');
                  }}
                >
                  Thêm
                </button>
              </div>
              <label className="btn btn-sm" style={{ width: 'fit-content' }}>
                Chọn nhiều ảnh từ máy
                <input type="file" accept="image/*" multiple hidden onChange={handleGalleryUpload} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {config.galleryImages.map((src, idx) => (
                  <div key={idx} style={{ position: 'relative' }}>
                    <img
                      src={src}
                      alt=""
                      style={{ width: '100%', height: 64, objectFit: 'cover', borderRadius: 8 }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          galleryImages: config.galleryImages.filter((_, i) => i !== idx),
                        })
                      }
                      style={{
                        position: 'absolute',
                        top: 2,
                        right: 2,
                        background: 'rgba(0,0,0,.65)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '50%',
                        width: 20,
                        height: 20,
                        cursor: 'pointer',
                        fontSize: 11,
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="field-label">Cột mốc Chuyện tình yêu ({config.story.length})</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  onChange({
                    ...config,
                    story: [
                      ...config.story,
                      {
                        id: `st-${Date.now()}`,
                        date: 'Tháng .../2026',
                        title: 'Kỷ niệm mới',
                        description: 'Mô tả khoảnh khắc đáng nhớ...',
                      },
                    ],
                  })
                }
              >
                <Plus size={14} /> Thêm mốc
              </button>
            </div>

            {config.story.map((st) => (
              <div key={st.id} className="editor-card">
                <div className="editor-card-head">
                  <span>{st.title}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onChange({ ...config, story: config.story.filter((x) => x.id !== st.id) })
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="field-row">
                  <input
                    className="field-input"
                    value={st.date}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        story: config.story.map((x) =>
                          x.id === st.id ? { ...x, date: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="field-input"
                    value={st.title}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        story: config.story.map((x) =>
                          x.id === st.id ? { ...x, title: e.target.value } : x
                        ),
                      })
                    }
                  />
                </div>
                <textarea
                  rows={2}
                  className="field-textarea"
                  value={st.description}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      story: config.story.map((x) =>
                        x.id === st.id ? { ...x, description: e.target.value } : x
                      ),
                    })
                  }
                />
              </div>
            ))}
          </>
        )}

        {tab === 'gift' && (
          <>
            {(['groom', 'bride'] as const).map((side) => {
              const acc = config.banks[side];
              return (
                <div key={side} className="editor-card">
                  <div className="editor-card-head">{acc.roleLabel}</div>
                  <select
                    className="field-select"
                    value={acc.bankBin}
                    onChange={(e) => {
                      const bank = VIETNAM_BANKS.find((b) => b.bin === e.target.value);
                      onChange({
                        ...config,
                        banks: {
                          ...config.banks,
                          [side]: {
                            ...acc,
                            bankBin: e.target.value,
                            bankName: bank?.name || acc.bankName,
                          },
                        },
                      });
                    }}
                  >
                    {VIETNAM_BANKS.map((b) => (
                      <option key={b.bin} value={b.bin}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="field-input"
                    placeholder="Số tài khoản"
                    value={acc.accountNumber}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        banks: {
                          ...config.banks,
                          [side]: { ...acc, accountNumber: e.target.value },
                        },
                      })
                    }
                  />
                  <input
                    className="field-input"
                    placeholder="Chủ tài khoản (không dấu)"
                    value={acc.accountHolder}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        banks: {
                          ...config.banks,
                          [side]: { ...acc, accountHolder: e.target.value.toUpperCase() },
                        },
                      })
                    }
                  />
                </div>
              );
            })}
          </>
        )}

        {tab === 'guests' && (
          <>
            <div className="editor-card">
              <div className="editor-card-head">Tạo link mời riêng cho từng khách</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="field-input"
                  placeholder="VD: Anh Minh & Gia đình"
                  value={inviteGuestName}
                  onChange={(e) => setInviteGuestName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (!inviteGuestName.trim()) return;
                    onCopyGuestLink(inviteGuestName.trim());
                  }}
                >
                  <Link2 size={13} /> Copy
                </button>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Thiệp sẽ hiển thị &ldquo;Trân trọng kính mời: [Tên khách]&rdquo; trên phong bì và đầu trang.
              </div>
            </div>

            <div className="editor-card">
              <div className="editor-card-head">Nhận RSVP &amp; Lời chúc tự động (Webhook)</div>
              <input
                className="field-input"
                placeholder="Dán link Google Apps Script / Formspree (tùy chọn)"
                value={config.webhookUrl}
                onChange={(e) => onChange({ ...config, webhookUrl: e.target.value })}
              />
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Khi dùng Google Apps Script có <code>doGet</code> + <code>doPost</code>, Sổ Lưu Bút
                sẽ tự đồng bộ 2 chiều để mọi khách đều thấy lời chúc của nhau.
              </div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ width: 'fit-content' }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
                    onNotify?.('Đã copy code Google Apps Script (2 chiều)!');
                  } catch {
                    onNotify?.('Không thể copy tự động, vui lòng copy từ hướng dẫn.');
                  }
                }}
              >
                Copy code Apps Script (2 chiều)
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="field-label">
                RSVP ({rsvps.length}) &amp; Lời chúc ({wishes.length})
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {rsvps.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => exportRsvpsToCsv(rsvps, config.slug)}
                  >
                    <Download size={13} /> Xuất CSV
                  </button>
                )}
                <button type="button" className="btn btn-sm" onClick={onClearGuests}>
                  Xóa test
                </button>
              </div>
            </div>
            {rsvps.length === 0 ? (
              <div className="editor-card" style={{ color: '#64748b', fontSize: '0.82rem' }}>
                Chưa có khách nào gửi xác nhận RSVP trên trình duyệt này. Hãy thử điền form RSVP ở
                cửa sổ xem trước bên phải.
              </div>
            ) : (
              rsvps.map((r) => (
                <div key={r.id} className="editor-card">
                  <div className="editor-card-head">
                    <span>{r.name}</span>
                    <span>{r.attending === 'yes' ? `Tham dự (${r.guestsCount})` : 'Vắng mặt'}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                    {SIDE_LABELS[r.side] || r.side} {r.phone ? `• ${r.phone}` : ''}{' '}
                    {r.note ? `• ${r.note}` : ''}
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </aside>
  );
};
