import type { CharacterMemoryState } from '../world/characterRig';

export type StoryChapter =
  | 'PROLOGUE'
  | 'CHAPTER_1_PROJECTS'
  | 'CHAPTER_2_TOWNHALL'
  | 'CHAPTER_3_RUNES'
  | 'CHAPTER_4_POND'
  | 'EPILOGUE';

export type MemoryKey = keyof CharacterMemoryState;

export type QuestAction =
  | 'TALK_GUIDE'
  | 'INSPECT_PROJECT'
  | 'INSPECT_TOWNHALL'
  | 'INSPECT_RUNES'
  | 'GET_COIN'
  | 'TOSS_COIN'
  | 'CONCLUDE_EPILOGUE'
  | 'DEFEAT_BOSS';

export type DistrictKey =
  | 'plaza'
  | 'projects'
  | 'townhall'
  | 'runes'
  | 'pond'
  | 'overlook'
  | 'stairs';

export interface StoryProgressState {
  saveVersion: 2;
  chapter: StoryChapter;
  introSeen: boolean;
  hasCoin: boolean;
  wishedAtPond: boolean;
  bossDefeated: boolean;
  epilogueConcluded: boolean;
  discoveredLocations: DistrictKey[];
}

export interface ChapterMeta {
  index: number;
  badge: string;
  title: string;
  objective: string;
  destinationLabel: string;
  targetDistrict: DistrictKey;
  targetInteractableIds: string[];
  targetPosition: { x: number; z: number };
  rewardMemory: MemoryKey | null;
  rewardLabel: string | null;
}

export const STORAGE_KEY = 'portfolio_v3_3_save_v2';
export const LEGACY_SAVE_KEY = 'portfolio_v3_3_save_v1';

export const CHAPTER_ORDER: StoryChapter[] = [
  'PROLOGUE',
  'CHAPTER_1_PROJECTS',
  'CHAPTER_2_TOWNHALL',
  'CHAPTER_3_RUNES',
  'CHAPTER_4_POND',
  'EPILOGUE',
];

export const CHAPTER_META: Record<StoryChapter, ChapterMeta> = {
  PROLOGUE: {
    index: 0,
    badge: 'Prologue',
    title: 'The Fall',
    objective: 'Speak with Wobbleton the Town Guide in Town Square.',
    destinationLabel: 'Town Square',
    targetDistrict: 'plaza',
    targetInteractableIds: ['guide'],
    targetPosition: { x: 2.6, z: 5.2 },
    rewardMemory: 'shoes',
    rewardLabel: 'Brown Leather Oxfords',
  },
  CHAPTER_1_PROJECTS: {
    index: 1,
    badge: 'Chapter 1',
    title: 'A Place to Begin',
    objective: 'Follow Market Lane west and inspect any Project Studio.',
    destinationLabel: 'West Project District',
    targetDistrict: 'projects',
    targetInteractableIds: [
      'projects_vision',
      'projects_cyber',
      'projects_arcade',
      'projects_ecology',
      'projects_fullstack',
    ],
    targetPosition: { x: -22.2, z: 5.6 },
    rewardMemory: 'pants',
    rewardLabel: 'Charcoal Tailored Trousers',
  },
  CHAPTER_2_TOWNHALL: {
    index: 2,
    badge: 'Chapter 2',
    title: 'The Records of a Life',
    objective: 'Walk North Civic Avenue to Town Hall and open the Certificate Archive.',
    destinationLabel: 'North Town Hall',
    targetDistrict: 'townhall',
    targetInteractableIds: ['townhall'],
    targetPosition: { x: 0, z: -32.2 },
    rewardMemory: 'shirt',
    rewardLabel: 'Crisp White Dress Shirt',
  },
  CHAPTER_3_RUNES: {
    index: 3,
    badge: 'Chapter 3',
    title: 'Knowledge Etched in Stone',
    objective: 'Take the northeast woodland trail to Rune Stone Cove.',
    destinationLabel: 'Northeast Rune Cove',
    targetDistrict: 'runes',
    targetInteractableIds: ['runes'],
    targetPosition: { x: 34.0, z: -26.2 },
    rewardMemory: 'blazer',
    rewardLabel: 'Navy Tailored Blazer',
  },
  CHAPTER_4_POND: {
    index: 4,
    badge: 'Chapter 4',
    title: 'A Wish Remembered',
    objective: 'Speak with Captain Stump east of the plaza and toss his coin from the Boat Ramp.',
    destinationLabel: 'East Wishing Pond',
    targetDistrict: 'pond',
    targetInteractableIds: ['fisherman', 'pond_ramp'],
    targetPosition: { x: 32.6, z: 6.8 },
    rewardMemory: 'head',
    rewardLabel: 'Identity & Pond Secret (100%)',
  },
  EPILOGUE: {
    index: 5,
    badge: 'Epilogue',
    title: 'The Whole Picture',
    objective: 'Identity restored! Revisit the Town Guide or cross South Stone Bridge to confront the Sentient Stairs.',
    destinationLabel: 'Southern Orchard & Stairs',
    targetDistrict: 'stairs',
    targetInteractableIds: ['guide', 'stairs_boss'],
    targetPosition: { x: 0, z: 38.2 },
    rewardMemory: null,
    rewardLabel: null,
  },
};

export function chapterIndex(ch: StoryChapter): number {
  return CHAPTER_ORDER.indexOf(ch);
}

export function createFreshSave(): StoryProgressState {
  return {
    saveVersion: 2,
    chapter: 'PROLOGUE',
    introSeen: false,
    hasCoin: false,
    wishedAtPond: false,
    bossDefeated: false,
    epilogueConcluded: false,
    discoveredLocations: ['plaza'],
  };
}

export function deriveMemoryFromChapter(chapter: StoryChapter): CharacterMemoryState {
  const idx = chapterIndex(chapter);
  return {
    shoes: idx >= 1,
    pants: idx >= 2,
    shirt: idx >= 3,
    blazer: idx >= 4,
    head: idx >= 5,
  };
}

export function getMemoryProgress(mem: CharacterMemoryState): number {
  const count = [mem.shoes, mem.pants, mem.shirt, mem.blazer, mem.head].filter(Boolean).length;
  return count * 20;
}

export type StoryZoneGate =
  | 'guide'
  | 'projects'
  | 'townhall'
  | 'runes'
  | 'pond_coin'
  | 'pond_wish'
  | 'epilogue';

export function canUnlockZone(chapter: StoryChapter, zone: StoryZoneGate): boolean {
  switch (zone) {
    case 'guide':
      return chapter === 'PROLOGUE';
    case 'projects':
      return chapter === 'CHAPTER_1_PROJECTS';
    case 'townhall':
      return chapter === 'CHAPTER_2_TOWNHALL';
    case 'runes':
      return chapter === 'CHAPTER_3_RUNES';
    case 'pond_coin':
    case 'pond_wish':
      return chapter === 'CHAPTER_4_POND';
    case 'epilogue':
      return chapter === 'EPILOGUE';
  }
}

export function isDistrictUnlockedForStory(chapter: StoryChapter, district: DistrictKey): boolean {
  const idx = chapterIndex(chapter);
  switch (district) {
    case 'plaza':
    case 'overlook':
      return true;
    case 'projects':
      return idx >= 1;
    case 'townhall':
      return idx >= 2;
    case 'runes':
      return idx >= 3;
    case 'pond':
      return idx >= 4;
    case 'stairs':
      return idx >= 5;
  }
}

export interface QuestTransitionResult {
  nextState: StoryProgressState;
  unlockedMemory: MemoryKey | null;
  chapterCompleted: StoryChapter | null;
  advanced: boolean;
}

export function advanceQuestForAction(
  state: StoryProgressState,
  action: QuestAction
): QuestTransitionResult {
  const next: StoryProgressState = {
    ...state,
    discoveredLocations: [...state.discoveredLocations],
  };

  if (action === 'TALK_GUIDE' && state.chapter === 'PROLOGUE') {
    next.chapter = 'CHAPTER_1_PROJECTS';
    if (!next.discoveredLocations.includes('projects')) {
      next.discoveredLocations.push('projects');
    }
    return {
      nextState: next,
      unlockedMemory: 'shoes',
      chapterCompleted: 'PROLOGUE',
      advanced: true,
    };
  }

  if (action === 'INSPECT_PROJECT' && state.chapter === 'CHAPTER_1_PROJECTS') {
    next.chapter = 'CHAPTER_2_TOWNHALL';
    if (!next.discoveredLocations.includes('projects')) next.discoveredLocations.push('projects');
    if (!next.discoveredLocations.includes('townhall')) next.discoveredLocations.push('townhall');
    return {
      nextState: next,
      unlockedMemory: 'pants',
      chapterCompleted: 'CHAPTER_1_PROJECTS',
      advanced: true,
    };
  }

  if (action === 'INSPECT_TOWNHALL' && state.chapter === 'CHAPTER_2_TOWNHALL') {
    next.chapter = 'CHAPTER_3_RUNES';
    if (!next.discoveredLocations.includes('townhall')) next.discoveredLocations.push('townhall');
    if (!next.discoveredLocations.includes('runes')) next.discoveredLocations.push('runes');
    return {
      nextState: next,
      unlockedMemory: 'shirt',
      chapterCompleted: 'CHAPTER_2_TOWNHALL',
      advanced: true,
    };
  }

  if (action === 'INSPECT_RUNES' && state.chapter === 'CHAPTER_3_RUNES') {
    next.chapter = 'CHAPTER_4_POND';
    if (!next.discoveredLocations.includes('runes')) next.discoveredLocations.push('runes');
    if (!next.discoveredLocations.includes('pond')) next.discoveredLocations.push('pond');
    return {
      nextState: next,
      unlockedMemory: 'blazer',
      chapterCompleted: 'CHAPTER_3_RUNES',
      advanced: true,
    };
  }

  if (action === 'GET_COIN' && state.chapter === 'CHAPTER_4_POND') {
    if (!state.hasCoin && !state.wishedAtPond) {
      next.hasCoin = true;
      return {
        nextState: next,
        unlockedMemory: null,
        chapterCompleted: null,
        advanced: true,
      };
    }
    return { nextState: state, unlockedMemory: null, chapterCompleted: null, advanced: false };
  }

  if (action === 'TOSS_COIN' && state.chapter === 'CHAPTER_4_POND' && state.hasCoin && !state.wishedAtPond) {
    next.hasCoin = false;
    next.wishedAtPond = true;
    next.chapter = 'EPILOGUE';
    if (!next.discoveredLocations.includes('stairs')) next.discoveredLocations.push('stairs');
    return {
      nextState: next,
      unlockedMemory: 'head',
      chapterCompleted: 'CHAPTER_4_POND',
      advanced: true,
    };
  }

  if (action === 'CONCLUDE_EPILOGUE' && state.chapter === 'EPILOGUE' && !state.epilogueConcluded) {
    next.epilogueConcluded = true;
    return {
      nextState: next,
      unlockedMemory: null,
      chapterCompleted: 'EPILOGUE',
      advanced: true,
    };
  }

  if (action === 'DEFEAT_BOSS' && !state.bossDefeated) {
    next.bossDefeated = true;
    if (!next.discoveredLocations.includes('stairs')) next.discoveredLocations.push('stairs');
    return {
      nextState: next,
      unlockedMemory: null,
      chapterCompleted: null,
      advanced: true,
    };
  }

  return { nextState: state, unlockedMemory: null, chapterCompleted: null, advanced: false };
}

export function discoverDistrict(state: StoryProgressState, district: DistrictKey): StoryProgressState {
  if (state.discoveredLocations.includes(district)) return state;
  return {
    ...state,
    discoveredLocations: [...state.discoveredLocations, district],
  };
}

export interface ChapterNpcReply {
  speaker: string;
  role: string;
  text: string;
  actionLabel?: string;
  actionType: 'OPEN_ARCHIVE' | 'OPEN_RUNES' | 'OPEN_POND_SECRET' | 'OPEN_PROFILE_SUMMARY' | 'NONE';
  gatingWarning?: boolean;
}

export function getChapterNpcDialogue(
  npcId: 'guide' | 'townhall' | 'runes' | 'fisherman',
  state: StoryProgressState,
  profileName = 'Karthikeya Ganugula'
): ChapterNpcReply {
  const ch = state.chapter;

  if (npcId === 'guide') {
    if (ch === 'PROLOGUE') {
      return {
        speaker: 'Wobbleton the Guide',
        role: 'Town Greeter',
        text:
          'Oof — easy there, friend! That staircase beyond the southern creek knocked half your memories loose. Let me lace your Brown Leather Oxfords first! Now head west along Market Lane to inspect any Project Studio.',
        actionType: 'NONE',
      };
    }
    if (ch === 'EPILOGUE') {
      return {
        speaker: 'Wobbleton the Guide',
        role: 'Town Greeter',
        text: `Look at you, ${profileName} — Oxfords polished, navy blazer crisp, glasses settled! The whole village remembers your name now. View your Profile Chronicle anytime, or cross the Southern Stone Bridge to face the Sentient Stairs.`,
        actionLabel: 'Open Profile Summary',
        actionType: 'OPEN_PROFILE_SUMMARY',
      };
    }
    const meta = CHAPTER_META[ch];
    return {
      speaker: 'Wobbleton the Guide',
      role: 'Town Greeter',
      text: `You're on ${meta.badge}: "${meta.title}". ${meta.objective} Press [M] or click Slot 5 anytime to consult your full Village Map.`,
      actionType: 'NONE',
    };
  }

  if (npcId === 'townhall') {
    if (chapterIndex(ch) < 2) {
      return {
        speaker: 'Barnaby P. Inkwell',
        role: 'Town Hall Archivist',
        text: `Hold steady, traveler! Chapter 2 opens this civic memory after you explore a West Project Studio first. Recruiters can still peek inside the Certificate Ledger right now if needed!`,
        actionLabel: 'Preview Certificate Ledger',
        actionType: 'OPEN_ARCHIVE',
        gatingWarning: true,
      };
    }
    if (ch === 'CHAPTER_2_TOWNHALL') {
      return {
        speaker: 'Barnaby P. Inkwell',
        role: 'Town Hall Archivist',
        text: `Welcome to Town Hall! All verified certificates, credentials, and skill badges are filed here. Open the Certificate Archive now to recall your Crisp White Dress Shirt (60% identity)!`,
        actionLabel: 'Open Certificate Archive',
        actionType: 'OPEN_ARCHIVE',
      };
    }
    return {
      speaker: 'Barnaby P. Inkwell',
      role: 'Town Hall Archivist',
      text: `Your certificates shine in the ledger. Take the northeast woodland path toward Rune Stone Cove whenever you are ready to continue.`,
      actionLabel: 'View Certificate Archive',
      actionType: 'OPEN_ARCHIVE',
    };
  }

  if (npcId === 'runes') {
    if (chapterIndex(ch) < 3) {
      return {
        speaker: 'Old Man Pebble',
        role: 'Rune Stone Historian',
        text: `These carved stones record university semesters, CGPA, and engineering internships — yet Chapter 2's Town Hall records must come first before the runes restore your blazer. You may still read the carvings early!`,
        actionLabel: 'Read Runes Anyway',
        actionType: 'OPEN_RUNES',
        gatingWarning: true,
      };
    }
    if (ch === 'CHAPTER_3_RUNES') {
      return {
        speaker: 'Old Man Pebble',
        role: 'Rune Stone Historian',
        text: `Three ancient monoliths gleam with your academics and research milestones. Inspect the carved runes to reclaim your Navy Tailored Blazer!`,
        actionLabel: 'Inspect Rune Monoliths',
        actionType: 'OPEN_RUNES',
      };
    }
    return {
      speaker: 'Old Man Pebble',
      role: 'Rune Stone Historian',
      text: `Well remembered! Follow the garden lane south-east toward the Wishing Pond and meet Captain Stump by his stump.`,
      actionLabel: 'Read Runestones Again',
      actionType: 'OPEN_RUNES',
    };
  }

  // fisherman
  if (chapterIndex(ch) < 4) {
    return {
      speaker: 'Captain Stump',
      role: 'Pond Angler',
      text: `Whoa there! I've got a shiny brass Wishing Coin waiting in my tackle box, but I only hand it over once you reach Chapter 4 after Rune Stone Cove. Come back once your Navy Blazer is on!`,
      actionType: 'NONE',
      gatingWarning: true,
    };
  }
  if (ch === 'CHAPTER_4_POND') {
    if (state.hasCoin) {
      return {
        speaker: 'Captain Stump',
        role: 'Pond Angler',
        text: `That Wishing Coin is yours! Step onto the wooden Timber Boat Ramp just beside my stump and press [E] (or Slot 4) to send it skipping across the lilies.`,
        actionType: 'NONE',
      };
    }
    return {
      speaker: 'Captain Stump',
      role: 'Pond Angler',
      text: `Aha, Chapter 4! Catch this lucky brass Wishing Coin from me, step right onto the Timber Boat Ramp beside the pond, and cast your wish!`,
      actionType: 'NONE',
    };
  }
  return {
    speaker: 'Captain Stump',
    role: 'Pond Angler',
    text: `Best coin-skip this village pond has ever seen! The ducks are still bragging about it.`,
    actionLabel: 'Recall Pond Secret',
    actionType: 'OPEN_POND_SECRET',
  };
}

/**
 * Supports both v2 sequential saves and legacy v1 saves ({ introSeen, memoryState, visitedZones, hasCoin, coinThrown, bossDefeated }).
 */
export function migrateAndLoadSave(rawJson: string | null): StoryProgressState {
  if (!rawJson) return createFreshSave();
  try {
    const parsed = JSON.parse(rawJson) as Partial<
      StoryProgressState & {
        memoryState?: Partial<CharacterMemoryState>;
        memory?: Partial<CharacterMemoryState>;
        visitedZones?: string[];
        coinThrown?: boolean;
      }
    >;

    if (parsed.saveVersion === 2 && parsed.chapter && CHAPTER_ORDER.includes(parsed.chapter)) {
      const ch = parsed.chapter;
      return {
        saveVersion: 2,
        chapter: ch,
        introSeen: Boolean(parsed.introSeen),
        hasCoin: ch === 'CHAPTER_4_POND' ? Boolean(parsed.hasCoin) : false,
        wishedAtPond: chapterIndex(ch) >= 5 || Boolean(parsed.wishedAtPond),
        bossDefeated: Boolean(parsed.bossDefeated),
        epilogueConcluded: Boolean(parsed.epilogueConcluded),
        discoveredLocations: Array.isArray(parsed.discoveredLocations)
          ? (parsed.discoveredLocations.filter((d): d is DistrictKey =>
              ['plaza', 'projects', 'townhall', 'runes', 'pond', 'overlook', 'stairs'].includes(String(d))
            ) as DistrictKey[])
          : ['plaza'],
      };
    }

    // Migrate v1 save payload
    const m = parsed.memoryState || parsed.memory || {};
    let chapter: StoryChapter = 'PROLOGUE';
    if (m.head || parsed.coinThrown || parsed.wishedAtPond) chapter = 'EPILOGUE';
    else if (m.blazer) chapter = 'CHAPTER_4_POND';
    else if (m.shirt) chapter = 'CHAPTER_3_RUNES';
    else if (m.pants) chapter = 'CHAPTER_2_TOWNHALL';
    else if (m.shoes) chapter = 'CHAPTER_1_PROJECTS';

    const discovered: DistrictKey[] = ['plaza'];
    const idx = chapterIndex(chapter);
    if (idx >= 1) discovered.push('projects');
    if (idx >= 2) discovered.push('townhall');
    if (idx >= 3) discovered.push('runes');
    if (idx >= 4) discovered.push('pond');
    if (parsed.bossDefeated) discovered.push('stairs');

    return {
      saveVersion: 2,
      chapter,
      introSeen: Boolean(parsed.introSeen),
      hasCoin: chapter === 'CHAPTER_4_POND' ? Boolean(parsed.hasCoin) : false,
      wishedAtPond: chapter === 'EPILOGUE' || Boolean(parsed.coinThrown || parsed.wishedAtPond),
      bossDefeated: Boolean(parsed.bossDefeated),
      epilogueConcluded: false,
      discoveredLocations: discovered,
    };
  } catch {
    return createFreshSave();
  }
}
