export interface SocialIntegrationPrefs {
  whatsappEnabled: boolean;
  instagramEnabled: boolean;
  updatedAt: number;
}

const DEFAULT_PREFS: SocialIntegrationPrefs = {
  whatsappEnabled: true,
  instagramEnabled: true,
  updatedAt: 0,
};

export const SOCIAL_PREFS_EVENT = 'replywala-social-prefs-changed';

function getStorageKey(uid?: string | null): string {
  return `replywala_social_prefs_${uid || 'guest'}`;
}

export function loadSocialPrefs(uid?: string | null): SocialIntegrationPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SocialIntegrationPrefs>;
    return {
      whatsappEnabled:
        typeof parsed.whatsappEnabled === 'boolean' ? parsed.whatsappEnabled : true,
      instagramEnabled:
        typeof parsed.instagramEnabled === 'boolean' ? parsed.instagramEnabled : true,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveSocialPrefs(
  uid: string | undefined | null,
  prefs: SocialIntegrationPrefs
): void {
  if (typeof window === 'undefined') return;
  try {
    const next: SocialIntegrationPrefs = {
      ...prefs,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SOCIAL_PREFS_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export async function copyReplySafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
}

/**
 * Parses an exported WhatsApp .txt chat file and returns the last 14 meaningful
 * messages formatted cleanly for AI Reply Studio without timestamps or system clutter.
 */
export function parseWhatsAppExportText(rawText: string): string {
  const lines = rawText.replace(/\r/g, '').split('\n');
  const parsedMessages: string[] = [];

  // Matches standard WhatsApp Android & iOS export prefixes:
  // "14/12/26, 9:42 pm - Riya: message" OR "[14/12/26, 21:42:10] Riya: message"
  const waLineRegex =
    /^(?:\[?\d{1,4}[\/.-]\d{1,2}[\/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[apAP][mM])?\]?\s*[-–]?\s*)(.+)$/;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const match = trimmed.match(waLineRegex);
    const content = (match ? match[1] : trimmed).trim();

    if (
      !content ||
      /messages and calls are end-to-end encrypted/i.test(content) ||
      /^<media omitted>$/i.test(content) ||
      /:\s*<media omitted>$/i.test(content) ||
      /this message was deleted/i.test(content) ||
      /you deleted this message/i.test(content)
    ) {
      continue;
    }

    if (match) {
      parsedMessages.push(content);
    } else if (parsedMessages.length > 0) {
      // Multi-line continuation of previous message
      parsedMessages[parsedMessages.length - 1] += ` ${content}`;
    } else {
      parsedMessages.push(content);
    }
  }

  return parsedMessages.slice(-14).join('\n');
}
