import {
  DEFAULT_WEDDING_CONFIG,
  DEFAULT_WISHES,
  GuestWish,
  RsvpEntry,
  WeddingConfig,
} from '../types/wedding';

const DRAFT_KEY = 'thiep_cuoi_studio_draft_v1';
const WISHES_PREFIX = 'thiep_cuoi_wishes_v1_';
const RSVP_PREFIX = 'thiep_cuoi_rsvp_v1_';

export function loadDraftConfig(): WeddingConfig {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return DEFAULT_WEDDING_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WeddingConfig>;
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
    return DEFAULT_WEDDING_CONFIG;
  }
}

export function saveDraftConfig(config: WeddingConfig): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors if user uploads huge data URLs
  }
}

export function resetDraftConfig(): WeddingConfig {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_WEDDING_CONFIG;
}

export function loadWishes(slug: string, allowSampleFallback = false): GuestWish[] {
  const fallback =
    allowSampleFallback && slug === DEFAULT_WEDDING_CONFIG.slug ? DEFAULT_WISHES : [];
  try {
    const raw = localStorage.getItem(`${WISHES_PREFIX}${slug}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function addWish(slug: string, name: string, message: string): GuestWish[] {
  const current = loadWishes(slug, false);
  const next: GuestWish[] = [
    {
      id: `w-${Date.now()}`,
      name: name.trim(),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  try {
    localStorage.setItem(`${WISHES_PREFIX}${slug}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadRsvps(slug: string): RsvpEntry[] {
  try {
    const raw = localStorage.getItem(`${RSVP_PREFIX}${slug}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addRsvp(
  slug: string,
  entry: Omit<RsvpEntry, 'id' | 'createdAt'>
): RsvpEntry[] {
  const current = loadRsvps(slug);
  const next: RsvpEntry[] = [
    {
      ...entry,
      id: `rsvp-${Date.now()}`,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ];
  try {
    localStorage.setItem(`${RSVP_PREFIX}${slug}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearGuestData(slug: string): void {
  try {
    localStorage.removeItem(`${WISHES_PREFIX}${slug}`);
    localStorage.removeItem(`${RSVP_PREFIX}${slug}`);
  } catch {
    // ignore
  }
}
