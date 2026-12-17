export interface PersonPlaybook {
  id: string;
  name: string;
  bond: string;
  textingStyle: string;
  goal: string;
  notes?: string;
  updatedAt: number;
}

export const BOND_OPTIONS = [
  'Crush',
  'Partner / Dating',
  'Best Friend',
  'Ex',
  'Family',
  'Work / Boss',
];

export const TEXTING_STYLE_OPTIONS = [
  'Dry / Short Texter',
  'Playful & Teasing',
  'Busy / Late Replier',
  'Sensitive & Emotional',
  'Hot & Cold / Guarded',
  'Balanced & Expressive',
];

export const GOAL_OPTIONS = [
  'Spark Attraction & Warmth',
  'Keep Conversation Alive',
  'Fix Misunderstanding',
  'Set Calm Boundary',
  'Reconnect After Silence',
  'Keep Peace & Respect',
];

function storageKey(uid: string): string {
  return `replywala_person_playbooks_${uid}`;
}

export function loadPersonPlaybooks(uid: string): PersonPlaybook[] {
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PersonPlaybook =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string'
    );
  } catch {
    return [];
  }
}

export function savePersonPlaybooks(uid: string, list: PersonPlaybook[]): void {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(list.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}
