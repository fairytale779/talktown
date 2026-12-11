import { create } from 'zustand';
import type { NpcProgress, Profile, ReviewItem, Session } from './data/types';
import { DEFAULT_PROFILE, db, loadAll, persist } from './lib/db';
import { affinityFromTalks, GRADUATE_STREAK } from './data/places';
import { localDate, yesterday } from './lib/util';
import { setMuted } from './lib/audio';
import type { SpeechStatus } from './lib/azure';

export type Screen = 'intro' | 'village' | 'place' | 'talk' | 'report' | 'quiz';

export interface ReportData {
  session: Session;
  durationSec: number;
  affinityBefore: number;
  affinityAfter: number;
}

interface State {
  loaded: boolean;
  screen: Screen;
  profile: Profile;
  progress: Record<string, NpcProgress>;
  reviews: ReviewItem[];
  talk: { npcId: string; topicId: string } | null;
  report: ReportData | null;
  place: string; // 지금 있는 장소 id (카페, 공원…)
  quizBack: Screen; // 퀴즈 닫으면 돌아갈 화면
  toast: { text: string; key: number } | null;
  greet: boolean; // 인트로 직후 카페에서 인사할지
  speech: SpeechStatus; // Azure 연결 상태 (off면 M1 방식으로 대체)

  init: () => Promise<void>;
  go: (s: Screen) => void;
  enterPlace: (placeId: string) => void;
  showToast: (text: string) => void;
  setProfile: (patch: Partial<Profile>) => void;
  startTalk: (npcId: string, topicId: string) => void;
  addReview: (item: ReviewItem) => void;
  setStreak: (id: string, streak: number) => void;
  finishSession: (session: Session, durationSec: number) => void;
  startQuiz: (from: Screen) => void;
}

const emptyProgress = (npcId: string): NpcProgress => ({ npcId, affinity: 0, talks: 0, met: false });

export const useStore = create<State>((set, get) => ({
  loaded: false,
  screen: 'intro',
  profile: DEFAULT_PROFILE,
  progress: {},
  reviews: [],
  talk: null,
  report: null,
  place: 'cafe',
  quizBack: 'place',
  toast: null,
  greet: false,
  speech: 'unknown',

  init: async () => {
    let data;
    try {
      data = await loadAll();
    } catch (e) {
      console.warn('[db] 불러오기 실패, 기본값으로 시작', e);
      data = { reviews: [], progress: {}, profile: DEFAULT_PROFILE };
    }
    setMuted(data.profile.muted);
    set({ ...data, loaded: true, screen: data.profile.introEnabled ? 'intro' : 'place', greet: !data.profile.introEnabled });
  },

  go: (screen) => set({ screen }),

  enterPlace: (place) => set({ place, screen: 'place' }),

  showToast: (text) => set({ toast: { text, key: Date.now() } }),

  setProfile: (patch) => {
    const profile = { ...get().profile, ...patch };
    if ('muted' in patch) setMuted(profile.muted);
    set({ profile });
    persist(() => db.kv.put({ key: 'profile', value: profile }));
  },

  startTalk: (npcId, topicId) => {
    const p = { ...(get().progress[npcId] ?? emptyProgress(npcId)), met: true };
    set({ talk: { npcId, topicId }, screen: 'talk', progress: { ...get().progress, [npcId]: p } });
    persist(() => db.progress.put(p));
  },

  addReview: (item) => {
    set({ reviews: [...get().reviews, item] });
    persist(() => db.reviews.put(item));
  },

  setStreak: (id, streak) => {
    const reviews = get().reviews.map((r) => (r.id === id ? { ...r, streak: Math.min(streak, GRADUATE_STREAK) } : r));
    set({ reviews });
    const item = reviews.find((r) => r.id === id);
    if (item) persist(() => db.reviews.put(item));
  },

  finishSession: (session, durationSec) => {
    const { progress, profile } = get();
    const before = progress[session.npcId] ?? emptyProgress(session.npcId);
    let after = before;
    let nextProfile = profile;

    if (session.completed) {
      const talks = before.talks + 1;
      after = { ...before, talks, affinity: Math.min(5, affinityFromTalks(talks)), met: true };
      const today = localDate();
      nextProfile = {
        ...profile,
        streakDays:
          profile.lastActiveDate === today
            ? profile.streakDays
            : profile.lastActiveDate === yesterday()
              ? profile.streakDays + 1
              : 1,
        lastActiveDate: today,
        todayDate: today,
        todayTalks: profile.todayDate === today ? profile.todayTalks + 1 : 1,
      };
    }

    set({
      progress: { ...progress, [session.npcId]: after },
      profile: nextProfile,
      report: { session, durationSec, affinityBefore: before.affinity, affinityAfter: after.affinity },
      screen: 'report',
    });
    persist(() =>
      db.transaction('rw', db.progress, db.sessions, db.kv, async () => {
        await db.progress.put(after);
        await db.sessions.put(session);
        await db.kv.put({ key: 'profile', value: nextProfile });
      }),
    );
  },

  startQuiz: (from) => set({ quizBack: from, screen: 'quiz' }),
}));

/* ---------- 파생 값 ---------- */

export const activeReviews = (reviews: ReviewItem[]) => reviews.filter((r) => r.streak < GRADUATE_STREAK);

/** 표시용 연속 학습일: 어제 이후로 안 했으면 0 */
export const shownStreak = (p: Profile) =>
  p.lastActiveDate === localDate() || p.lastActiveDate === yesterday() ? p.streakDays : 0;

export const shownTodayTalks = (p: Profile) => (p.todayDate === localDate() ? p.todayTalks : 0);
