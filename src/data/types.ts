// SPEC 8장 데이터 모델 + NPC/스크립트 설정 타입

export type Face = 'base' | 'happy' | 'sad';
export type NpcId = string;

export interface ReviewItem {
  id: string;
  kind: 'expression' | 'minor' | 'pronunciation';
  npcId: NpcId;
  userText: string; // 내가 한 말 (발음은 단어)
  correct: string; // 올바른 표현
  highlight?: { bad: string; good: string };
  koExplain?: string;
  score?: number; // 발음 항목의 단어 점수
  streak: number; // 연속 정답 0~3, 3이면 졸업
  createdAt: string;
}

export interface NpcProgress {
  npcId: NpcId;
  affinity: number; // 친밀도 0~5
  talks: number; // 대화 완료 횟수
  met: boolean; // NEW 배지용
}

export interface SessionTurn {
  speaker: 'npc' | 'me';
  text: string;
  face?: Face;
}

export interface Session {
  id: string;
  npcId: NpcId;
  topic: string;
  startedAt: string;
  endedAt?: string;
  completed?: boolean; // NPC 마무리 멘트까지 갔는지
  turns: SessionTurn[];
  expressionIds: string[];
  minorIds: string[];
  pronunciationIds: string[];
}

export interface Profile {
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  dailyGoal: number; // 기본 3
  todayDate: string;
  todayTalks: number;
  introEnabled: boolean;
  subtitles: boolean;
  muted: boolean;
  visited: boolean; // 재방문 인사용
  cafeGuideSeen: boolean;
  gender?: 'male' | 'female'; // '나' 캐릭터 모습. 없으면 처음에 고르게 함
}

/* ---------- NPC 설정 ---------- */

/** 임시 SVG 캐릭터 모양. 이미지 에셋이 들어오면 쓰이지 않음. */
export interface CharacterLook {
  kind?: 'human' | 'otter';
  hair?: string;
  shirt?: string;
  pony?: boolean;
  pigtails?: boolean;
  long?: boolean; // 어깨까지 오는 긴 머리
  kid?: boolean;
  brow?: boolean; // 기본 표정에 찌푸린 눈썹
  flat?: boolean; // 기본 표정 입이 일자
}

export interface VoiceConfig {
  /** 브라우저 기본 TTS용 (M1) */
  pitch: number;
  rate: number;
  /** Azure Neural TTS (M2) */
  azure?: {
    voice: string; // 영어 음성. Multilingual 음성이면 한국어도 같은 목소리로 읽음
    koVoice?: string; // 한국어 설명용 한국어 원어민 음성 (알아듣기 쉽게)
    koRate?: string; // 한국어 설명 속도, 기본 '-5%'
    pitch?: string; // SSML prosody, 예: '-8%'
    rate?: string; // 예: '+12%'
  };
}

export interface Topic {
  id: string;
  title: string;
  minAffinity: number; // 0이면 열림
}

export interface Issue {
  type: 'expression';
  bad: string; // 어색한 부분
  good: string; // 고친 부분
  userText: string; // 내가 한 말(첨삭 대상 문장)
  fullCorrect: string; // 올바른 전체 문장
  koExplain: string; // NPC 말투 한국어 설명
}

export interface Minor {
  wrong: string; // 틀린 구절
  right: string; // 고친 구절
  bad: string; // wrong 안의 틀린 부분
  good: string; // right 안의 고친 부분
  rule: string; // 관사, 시제…
}

/** M1 스크립트 전용: 발음 평가 대신 쓰는 가짜 결과 */
export interface ScriptedPronunciation {
  word: string;
  tip: string; // NPC 말투 한국어 발음 피드백
  attempts: { pron: number; prosody: number; fluency: number; wordScore: number }[];
  praise: string; // 통과 시 영어 칭찬
}

export type ScriptTurn =
  | { speaker: 'npc'; text: string; face: Face; end?: boolean }
  | {
      speaker: 'me';
      text: string;
      minor?: Minor;
      issue?: Issue;
      pron?: ScriptedPronunciation;
    };

export interface NpcDef {
  id: NpcId;
  name: string;
  placeId: string;
  role: string; // 성별 · 나이대 · 직업
  info: [string, string][]; // 성격, 목소리, 말 속도, 말투
  stars: 1 | 2 | 3;
  look: CharacterLook;
  voice: VoiceConfig;
  topics: Topic[];
  /** 연습 모드(정해진 대사) 대본: 주제 id별. 없는 주제는 첫 대본을 씀 */
  scripts?: Record<string, ScriptTurn[]>;
  /** 장소 화면에서 서 있는 위치 (장면 기준 %: x=가운데, y=발 위치(아래에서)) */
  spot?: { x: number; y: number; size?: number };
  /** 프롬프트용 페르소나 (M3) */
  persona: { personality: string; englishStyle: string; koreanStyle: string; examples: string[] };
  /** S00 인사 */
  greet?: { first: string; back: string };
  /** 첨삭 실패 시 멘트 (한국어, NPC 말투) */
  failLine?: string;
}

export interface PlaceDef {
  id: string;
  name: string;
  desc: string;
  open: boolean;
  ready: boolean; // MVP에서 실제 구현됐는지
  unlockHint?: string;
  /** 배경 이미지가 없을 때 쓰는 기본 색 (위→아래 그라데이션) */
  tint: [string, string];
  /** 장소 화면에서 '나'의 위치 (장면 기준 %) */
  meSpot: { x: number; y: number };
}
