import type { PlaceDef } from './types';

export const UNLOCK_TALKS = 10; // SPEC 12장 기본값

// MVP는 카페만 구현. 배경 이미지: src/assets/places/{id}.png (세로 9:16), 마을 카드: {id}_card.png — 없으면 tint 색으로 대체
export const PLACES: PlaceDef[] = [
  { id: 'cafe', name: '카페', desc: '커피 한 잔과 가벼운 대화', open: true, ready: true, tint: ['#3a2c2a', '#1d1a22'], meSpot: { x: 80, y: 3 } },
  { id: 'park', name: '공원', desc: '산책하며 나누는 수다', open: true, ready: false, tint: ['#1f3a3a', '#16241f'], meSpot: { x: 50, y: 3 } },
  { id: 'office', name: '회사', desc: '동료와 스몰토크', open: false, ready: false, unlockHint: `대화 ${UNLOCK_TALKS}회 달성 시 열려요`, tint: ['#262b3d', '#1a1d29'], meSpot: { x: 50, y: 3 } },
  { id: 'airport', name: '공항', desc: '여행 출발 전 체크인', open: false, ready: false, unlockHint: `대화 ${UNLOCK_TALKS}회 달성 시 열려요`, tint: ['#20304a', '#181d2a'], meSpot: { x: 50, y: 3 } },
  { id: 'hotel', name: '호텔', desc: '체크인과 요청하기', open: false, ready: false, unlockHint: `대화 ${UNLOCK_TALKS}회 달성 시 열려요`, tint: ['#3a2f22', '#1d1a18'], meSpot: { x: 50, y: 3 } },
  { id: 'interview', name: '면접장', desc: '긴장되는 영어 면접', open: false, ready: false, unlockHint: `대화 ${UNLOCK_TALKS}회 달성 시 열려요`, tint: ['#2a2a33', '#18181d'], meSpot: { x: 50, y: 3 } },
];
export const PLACE_BY_ID: Record<string, PlaceDef> = Object.fromEntries(PLACES.map((p) => [p.id, p]));

/** 친밀도 단계: 누적 대화 n회에 도달하면 하트 1개씩 (MVP 기본값) */
export const AFFINITY_STEPS = [1, 3, 6, 10, 15];
export const affinityFromTalks = (talks: number) => AFFINITY_STEPS.filter((t) => talks >= t).length;
export const talksToNext = (talks: number) => {
  const next = AFFINITY_STEPS.find((t) => talks < t);
  return next === undefined ? 0 : next - talks;
};

export const PASS_SCORE = 70; // 따라 말하기 통과 기준
export const MAX_TRIES = 3;
export const GRADUATE_STREAK = 3;
export const QUIZ_MAX = 10;
