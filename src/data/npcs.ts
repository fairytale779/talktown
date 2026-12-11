import type { NpcDef, ScriptTurn } from './types';
import { EXTRA_SCRIPTS } from './scripts';
import { NEW_NPCS } from './npcs-new';

// NPC 정의 (SPEC 6장). 새 NPC는 이 배열에 추가만 하면 됨.
// 카페: Emma, Ryan, Lily, Noah(npcs-new.ts) · 복습: Mochi. Jake/Sofia/Mr. Grant는 데이터만 (장소 잠금).

export const NPCS: NpcDef[] = [
  {
    id: 'emma',
    name: 'Emma',
    placeId: 'cafe',
    spot: { x: 50, y: 63, size: 84 }, // 카운터 뒤
    role: '여성 · 20대 · 바리스타',
    info: [
      ['성격', '밝고 리액션이 큼'],
      ['목소리', '여성 · 밝은 톤'],
      ['말 속도', '보통'],
      ['말투', '감탄사 많은 친근한 구어체'],
    ],
    stars: 1,
    look: { hair: '#F2C27B', shirt: '#7FE0C8', pony: true },
    voice: { pitch: 1.3, rate: 1, azure: { voice: 'en-US-AvaMultilingualNeural', koVoice: 'ko-KR-SunHiNeural', pitch: '+4%' } },
    topics: [
      { id: 'order', title: '커피 주문하기', minAffinity: 0 },
      { id: 'weather', title: '오늘 날씨 스몰토크', minAffinity: 0 },
      { id: 'weekend', title: 'Emma의 주말 계획', minAffinity: 3 },
    ],
    greet: { first: 'Hey, welcome in!', back: "Oh hey, you're back!" },
    failLine: '괜찮아! 나중에 복습하면 돼~ 계속 얘기하자!',
    persona: {
      personality: '밝고 리액션이 큼',
      englishStyle: '감탄사·리액션 많음, 친근한 구어체',
      koreanStyle: '밝고 친근한 반말',
      examples: [
        'Oh my gosh, I love that! So what can I get you?',
        "앗, 그건 이렇게 말하면 더 자연스러워! 'Could you ~?' 해봐~",
      ],
    },
    scripts: {
      order: [
        { speaker: 'npc', text: 'Hey, welcome in! Oh my gosh, I love your jacket! What can I get you?', face: 'happy' },
        {
          speaker: 'me',
          text: 'Can I get a iced vanilla latte?',
          minor: { wrong: 'a iced vanilla latte', right: 'an iced vanilla latte', bad: 'a', good: 'an', rule: '관사' },
        },
        { speaker: 'npc', text: 'Ooh, great choice! What size would you like?', face: 'base' },
        {
          speaker: 'me',
          text: 'Large, please. And I want that you make it less sweet.',
          issue: {
            type: 'expression',
            bad: 'I want that you',
            good: 'Could you',
            userText: 'I want that you make it less sweet.',
            fullCorrect: 'Could you make it less sweet?',
            koExplain: "앗, 'I want that you'는 좀 어색해! 부탁할 땐 'Could you'라고 하면 자연스러워~",
          },
          pron: {
            word: 'less',
            tip: "'less'의 L 소리가 약했어. 혀끝을 윗니 뒤에 살짝 붙여봐!",
            attempts: [
              { pron: 64, prosody: 70, fluency: 78, wordScore: 58 },
              { pron: 88, prosody: 82, fluency: 91, wordScore: 86 },
            ],
            praise: 'Perfect! You got it!',
          },
        },
        { speaker: 'npc', text: 'Totally! Less sweet, got it. Anything else for you?', face: 'happy' },
        {
          speaker: 'me',
          text: "No, that's all. My friend recommend this place.",
          minor: {
            wrong: 'My friend recommend this place',
            right: 'My friend recommended this place',
            bad: 'recommend',
            good: 'recommended',
            rule: '시제',
          },
        },
        { speaker: 'npc', text: "Aww, that's so sweet! Tell your friend I said hi. Here you go!", face: 'happy', end: true },
      ],
    },
  },
  {
    id: 'ryan',
    name: 'Ryan',
    placeId: 'cafe',
    spot: { x: 20, y: 28, size: 68 },
    role: '남성 · 30대 · 까칠한 손님',
    info: [
      ['성격', '퉁명스럽고 말이 짧음'],
      ['목소리', '남성 · 낮은 톤'],
      ['말 속도', '빠름'],
      ['말투', '단답 위주, 가끔 비꼼'],
    ],
    stars: 2,
    look: { hair: '#2A2D36', shirt: '#5C6377', brow: true, flat: true },
    voice: { pitch: 0.75, rate: 1.15, azure: { voice: 'en-US-AndrewMultilingualNeural', koVoice: 'ko-KR-BongJinNeural', pitch: '-8%', rate: '+12%' } },
    topics: [
      { id: 'seat', title: '자리 물어보기', minAffinity: 0 },
      { id: 'noise', title: '카페 소음에 대해', minAffinity: 0 },
      { id: 'secret', title: 'Ryan의 비밀 이야기', minAffinity: 3 },
    ],
    failLine: '됐어. 나중에 다시 해.',
    persona: {
      personality: '퉁명스럽고 말이 짧음',
      englishStyle: '단답 위주, 가끔 비꼼',
      koreanStyle: '짧고 무뚝뚝한 반말',
      examples: ['Yeah? And? Make it quick.', "틀렸어. 'Could you'라고 해. 다시."],
    },
    scripts: {
      seat: [
        { speaker: 'npc', text: '...What. You need something?', face: 'base' },
        {
          speaker: 'me',
          text: 'Sorry. This seat is empty?',
          issue: {
            type: 'expression',
            bad: 'This seat is empty?',
            good: 'Is this seat taken?',
            userText: 'This seat is empty?',
            fullCorrect: 'Is this seat taken?',
            koExplain: "틀렸어. 자리 물어볼 땐 'Is this seat taken?'이라고 해. 다시.",
          },
          pron: {
            word: 'taken',
            tip: "'taken' 첫 소리 T를 더 세게. 다시 해.",
            attempts: [
              { pron: 62, prosody: 68, fluency: 75, wordScore: 55 },
              { pron: 84, prosody: 80, fluency: 88, wordScore: 82 },
            ],
            praise: 'Fine. That works.',
          },
        },
        { speaker: 'npc', text: "No. It's not. Go ahead.", face: 'base' },
        { speaker: 'me', text: 'Thanks. I will be quiet.' },
        { speaker: 'npc', text: 'Good. ...Huh. Your English is not bad.', face: 'happy', end: true },
      ],
    },
  },
  {
    id: 'lily',
    name: 'Lily',
    placeId: 'cafe',
    spot: { x: 42, y: 8, size: 58 },
    role: '여자아이 · 7살',
    info: [
      ['성격', '호기심 많고 질문 폭탄'],
      ['목소리', '아이 목소리'],
      ['말 속도', '느림'],
      ['말투', '쉬운 단어, "Why?" 반복'],
    ],
    stars: 1,
    look: { hair: '#8A5A44', shirt: '#FFB3C1', pigtails: true, kid: true },
    voice: { pitch: 1.7, rate: 0.95, azure: { voice: 'en-US-AnaNeural', koVoice: 'ko-KR-SeoHyeonNeural', rate: '-8%' } },
    topics: [
      { id: 'drink', title: '좋아하는 음료 이야기', minAffinity: 0 },
      { id: 'today', title: '오늘 뭐 했는지', minAffinity: 0 },
      { id: 'secret', title: 'Lily의 비밀 이야기', minAffinity: 3 },
    ],
    failLine: '괜찮아요! 다음에 또 해봐요!',
    persona: {
      personality: '호기심 많고 질문 폭탄',
      englishStyle: '쉬운 단어, 짧은 문장, "Why?" 반복',
      koreanStyle: '아이 말투 해요체',
      examples: ['Why do you like coffee? Is it yummy?', '음~ 그건 이렇게 말하는 거래요! 같이 해봐요!'],
    },
    scripts: {
      drink: [
        { speaker: 'npc', text: 'Hi! Why are you here? Do you like coffee?', face: 'happy' },
        { speaker: 'me', text: 'Yes, I like coffee very much.' },
        { speaker: 'npc', text: 'Why? Coffee is bitter! I like hot chocolate!', face: 'base' },
        {
          speaker: 'me',
          text: 'Me too. Hot chocolate is more sweet.',
          minor: {
            wrong: 'Hot chocolate is more sweet',
            right: 'Hot chocolate is sweeter',
            bad: 'more sweet',
            good: 'sweeter',
            rule: '비교급',
          },
        },
        { speaker: 'npc', text: "Yay! We both like sweet things! We're friends now!", face: 'happy', end: true },
      ],
    },
  },
  {
    id: 'mochi',
    name: 'Mochi',
    placeId: 'review',
    role: '해달 마스코트 · 복습 담당',
    info: [
      ['성격', '순하고 착함'],
      ['목소리', '귀여운 톤'],
      ['말 속도', '느림'],
      ['말투', '아주 쉬운 영어, 문장 끝을 늘림'],
    ],
    stars: 1,
    look: { kind: 'otter' },
    // 해달이지만 목소리는 일반 NPC처럼 자연스럽게 (높낮이 변형 없음)
    voice: { pitch: 1.05, rate: 0.95, azure: { voice: 'en-US-EmmaMultilingualNeural', koVoice: 'ko-KR-JiMinNeural', rate: '-5%' } },
    topics: [],
    persona: {
      personality: '순하고 착함',
      englishStyle: '아주 쉬운 영어, 문장 끝을 늘림',
      koreanStyle: '순하고 다정한 반말',
      examples: ['Good job~ You did great~', '괜찮아~ 이렇게 말하면 돼~ 천천히 해봐~'],
    },
  },
  {
    id: 'jake',
    name: 'Jake',
    placeId: 'office',
    role: '남성 · 30대 · 회사 동료',
    info: [
      ['성격', '차분하고 예의 바름'],
      ['목소리', '남성 · 차분한 톤'],
      ['말 속도', '보통'],
      ['말투', '차분한 스몰토크, 맞장구'],
    ],
    stars: 2,
    look: { hair: '#4A3B33', shirt: '#8EA2FF' },
    voice: { pitch: 0.9, rate: 1, azure: { voice: 'en-US-BrianMultilingualNeural', koVoice: 'ko-KR-InJoonNeural' } },
    topics: [{ id: 'week', title: '이번 주 이야기', minAffinity: 0 }],
    persona: {
      personality: '차분하고 예의 바름',
      englishStyle: '차분한 스몰토크, 맞장구',
      koreanStyle: '부드러운 존댓말',
      examples: ["Nice. So how's your week going so far?", '이렇게 말해보시면 더 자연스러워요.'],
    },
  },
  {
    id: 'sofia',
    name: 'Sofia',
    placeId: 'airport',
    role: '여성 · 20대 · 여행 가이드',
    info: [
      ['성격', '수다스러움'],
      ['목소리', '여성 · 경쾌한 톤'],
      ['말 속도', '빠름'],
      ['말투', '문장 김, 슬랭·추임새'],
    ],
    stars: 2,
    look: { hair: '#1F1A17', shirt: '#F2C27B', pony: true },
    voice: { pitch: 1.2, rate: 1.15, azure: { voice: 'en-US-EmmaMultilingualNeural', koVoice: 'ko-KR-SunHiNeural', rate: '+12%' } },
    topics: [{ id: 'trip', title: '여행 일정 이야기', minAffinity: 0 }],
    persona: {
      personality: '수다스러움',
      englishStyle: '문장 김, 슬랭·추임새',
      koreanStyle: '수다스러운 반말',
      examples: ["So basically, you're gonna love it here, trust me!", '아 그거 진짜 많이들 틀려! 이렇게 말하면 돼.'],
    },
  },
  {
    id: 'grant',
    name: 'Mr. Grant',
    placeId: 'interview',
    role: '남성 · 50대 · 면접관',
    info: [
      ['성격', '까칠하고 단호함'],
      ['목소리', '남성 · 중후한 톤'],
      ['말 속도', '보통'],
      ['말투', '격식체, 꼬리 질문'],
    ],
    stars: 3,
    look: { hair: '#9AA0B2', shirt: '#2C3142', brow: true, flat: true },
    voice: { pitch: 0.7, rate: 1, azure: { voice: 'en-US-DavisNeural', koVoice: 'ko-KR-InJoonNeural', pitch: '-6%' } },
    topics: [{ id: 'intro', title: '자기소개', minAffinity: 0 }],
    persona: {
      personality: '까칠하고 단호함',
      englishStyle: '격식체, 꼬리 질문',
      koreanStyle: '딱딱한 하십시오체',
      examples: ['I see. Could you elaborate on that, please?', '그 표현은 면접에서 부적절합니다. 이렇게 말씀하십시오.'],
    },
  },
];

// 추가 NPC 합치기 + 기존 NPC에 나머지 주제 대본 합치기
NPCS.push(...NEW_NPCS);
for (const n of NPCS) if (EXTRA_SCRIPTS[n.id]) n.scripts = { ...n.scripts, ...EXTRA_SCRIPTS[n.id] };

export const NPC_BY_ID: Record<string, NpcDef> = Object.fromEntries(NPCS.map((n) => [n.id, n]));
export const npcsAt = (placeId: string) => NPCS.filter((n) => n.placeId === placeId);

/** 연습 모드 대본. 해당 주제 대본이 없으면 첫 번째 대본 */
export const scriptFor = (npc: NpcDef, topicId: string): ScriptTurn[] =>
  npc.scripts?.[topicId] ?? Object.values(npc.scripts ?? {})[0] ?? [];
