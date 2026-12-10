import Dexie, { type Table } from 'dexie';
import type { NpcProgress, Profile, ReviewItem, Session } from '../data/types';

// 단일 사용자 → 기기 로컬 IndexedDB (SPEC 3장)
class TalkTownDB extends Dexie {
  reviews!: Table<ReviewItem, string>;
  progress!: Table<NpcProgress, string>;
  sessions!: Table<Session, string>;
  kv!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('talk-town');
    this.version(1).stores({
      reviews: 'id, kind, npcId, streak, createdAt',
      progress: 'npcId',
      sessions: 'id, npcId, startedAt',
      kv: 'key',
    });
  }
}

export const db = new TalkTownDB();

export const DEFAULT_PROFILE: Profile = {
  streakDays: 0,
  lastActiveDate: '',
  dailyGoal: 3,
  todayDate: '',
  todayTalks: 0,
  introEnabled: true,
  subtitles: true,
  muted: false,
  visited: false,
  cafeGuideSeen: false,
};

export async function loadAll() {
  const [reviews, progress, profileRow] = await Promise.all([
    db.reviews.toArray(),
    db.progress.toArray(),
    db.kv.get('profile'),
  ]);
  return {
    reviews: reviews.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    progress: Object.fromEntries(progress.map((p) => [p.npcId, p])) as Record<string, NpcProgress>,
    profile: { ...DEFAULT_PROFILE, ...((profileRow?.value as Partial<Profile>) ?? {}) },
  };
}

/** 저장 실패(사파리 사생활 보호 모드 등)해도 앱은 계속 동작 */
export function persist(fn: () => Promise<unknown>) {
  fn().catch((e) => console.warn('[db] 저장 실패', e));
}
