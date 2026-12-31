export type CompanionId = 'scout' | 'aria' | 'bram' | 'entropy';

export type CompanionDisplayMode = 'full' | 'badge' | 'off';

export type CompanionMood =
  | 'idle'
  | 'exploring'
  | 'celebrating'
  | 'empathetic'
  | 'warning'
  | 'diverging';

export interface CompanionSettings {
  activeCompanion: CompanionId;
  displayMode: CompanionDisplayMode;
}

export interface CompanionMeta {
  id: CompanionId;
  name: string;
  role: string;
  tagline: string;
  personality: string;
  powerName: string;
  powerDescription: string;
}

export const COMPANION_CATALOG: CompanionMeta[] = [
  {
    id: 'scout',
    name: 'Scout',
    role: 'Curious Explorer',
    tagline: 'Compact rover-bot with tilting optical lenses',
    personality: 'Waves and bounces enthusiastically whenever you manipulate visual sandboxes and equations.',
    powerName: 'Break It',
    powerDescription: 'Jumps the visual sandbox to an extreme edge case so you see why the concept fails.',
  },
  {
    id: 'aria',
    name: 'Aria',
    role: 'Sleek Analyst',
    tagline: 'Floating geometric chassis with orbiting halo rings',
    personality: 'Glides smoothly and nods with quiet poise when you solve scenarios and build mastery.',
    powerName: 'Show the Math',
    powerDescription: 'Reveals a crisp KaTeX formula overlay with live variable breakdowns.',
  },
  {
    id: 'bram',
    name: 'Bram',
    role: 'Gentle Mentor',
    tagline: 'Warm articulated lantern-bot with attentive posture',
    personality: 'Leans in empathetically on tough concepts and gestures toward helpful audio replays.',
    powerName: 'Simpler Analogy',
    powerDescription: 'Switches the summary card to a plain-language everyday analogy.',
  },
  {
    id: 'entropy',
    name: 'Entropy',
    role: 'Forgetting-Curve Timer',
    tagline: 'Playful hourglass & ring figure tracking SM-2 decay',
    personality: 'Gently nudges you when overdue reviews pile up before memory fades.',
    powerName: '60-Sec Rescue',
    powerDescription: 'Starts a quick 3-card lightning review for overdue concepts.',
  },
];

export function getCompanionMeta(id: CompanionId): CompanionMeta {
  return COMPANION_CATALOG.find((c) => c.id === id) ?? COMPANION_CATALOG[0];
}

const COMPANION_KEY = 'ml_by_utsav_companion_v1';

export const DEFAULT_COMPANION_SETTINGS: CompanionSettings = {
  activeCompanion: 'scout',
  displayMode: 'full',
};

export function loadCompanionSettings(): CompanionSettings {
  try {
    const raw = window.localStorage.getItem(COMPANION_KEY);
    if (!raw) return DEFAULT_COMPANION_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CompanionSettings>;
    const validIds: CompanionId[] = ['scout', 'aria', 'bram', 'entropy'];
    const validModes: CompanionDisplayMode[] = ['full', 'badge', 'off'];
    return {
      activeCompanion: validIds.includes(parsed.activeCompanion as CompanionId)
        ? (parsed.activeCompanion as CompanionId)
        : 'scout',
      displayMode: validModes.includes(parsed.displayMode as CompanionDisplayMode)
        ? (parsed.displayMode as CompanionDisplayMode)
        : 'full',
    };
  } catch {
    return DEFAULT_COMPANION_SETTINGS;
  }
}

export function saveCompanionSettings(settings: CompanionSettings): void {
  try {
    window.localStorage.setItem(COMPANION_KEY, JSON.stringify(settings));
  } catch {
    // Ignore restricted storage
  }
}
