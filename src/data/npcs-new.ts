import type { NpcDef } from './types';

// 추가 NPC: 카페 Noah. (npcs.ts의 NPCS 배열에 합쳐짐)
// Azure 음성 이름은 실제 키로 아직 확인 전.

export const NEW_NPCS: NpcDef[] = [
  {
    id: 'noah',
    name: 'Noah',
    placeId: 'cafe',
    spot: { x: 80, y: 30, size: 68 },
    role: '남성 · 20대 · 시험 공부 중인 대학생',
    info: [
      ['성격', '수줍고 친절함'],
      ['목소리', '남성 · 부드러운 톤'],
      ['말 속도', '조금 느림'],
      ['말투', 'um, uh 같은 머뭇거림, 쉬운 문장'],
    ],
    stars: 1,
    look: { hair: '#3B2F2A', shirt: '#B9E28C' },
    voice: { pitch: 1, rate: 0.95, azure: { voice: 'en-US-ChristopherNeural', koVoice: 'ko-KR-GookMinNeural', rate: '-5%' } },
    topics: [
      { id: 'wifi', title: '와이파이 비밀번호 묻기', minAffinity: 0 },
      { id: 'exam', title: '시험 공부 이야기', minAffinity: 0 },
      { id: 'dream', title: 'Noah의 꿈 이야기', minAffinity: 3 },
    ],
    failLine: '괜찮아요… 다음에 같이 또 해봐요.',
    persona: {
      personality: '수줍고 친절함',
      englishStyle: '조심스러운 말투, um/uh 같은 머뭇거림, 짧고 쉬운 문장',
      koreanStyle: '조심스러운 해요체',
      examples: ["Oh, um, sure! It's, uh, on the card over there.", '아, 그건 이렇게 말하면 더 자연스러울 것 같아요…'],
    },
    scripts: {
      wifi: [
        { speaker: 'npc', text: 'Oh! Um, hi. Did you... need something?', face: 'base' },
        {
          speaker: 'me',
          text: 'Hi. Do you know the password of wifi?',
          issue: {
            type: 'expression',
            bad: 'the password of wifi',
            good: 'the Wi-Fi password',
            userText: 'Hi. Do you know the password of wifi?',
            fullCorrect: 'Hi. Do you know the Wi-Fi password?',
            koExplain: "아, 'password of wifi'보다 'the Wi-Fi password'라고 하면 더 자연스러워요.",
          },
          pron: {
            word: 'password',
            tip: "'password'는 '패스워드'보다 '패스-월드'처럼, w는 거의 안 들리게요.",
            attempts: [
              { pron: 65, prosody: 71, fluency: 78, wordScore: 60 },
              { pron: 88, prosody: 84, fluency: 90, wordScore: 86 },
            ],
            praise: 'Oh, um, perfect!',
          },
        },
        { speaker: 'npc', text: "Oh, sure! It's, um, coffee lover one two three. All small letters.", face: 'happy' },
        { speaker: 'me', text: 'Thank you. Are you a student?' },
        { speaker: 'npc', text: "Yeah, I'm studying for an exam. It's, uh, tomorrow.", face: 'base' },
        {
          speaker: 'me',
          text: 'Good luck! I hope you get good score.',
          minor: { wrong: 'get good score', right: 'get a good score', bad: 'good', good: 'a good', rule: '관사' },
        },
        { speaker: 'npc', text: "Thanks! That's, um, really nice of you.", face: 'happy', end: true },
      ],
      exam: [
        { speaker: 'npc', text: "Um... sorry, is my keyboard too loud? I'm studying for my exam.", face: 'base' },
        { speaker: 'me', text: "No, it's okay. What is your exam about?" },
        { speaker: 'npc', text: "It's biology. There's, uh, so much to remember.", face: 'sad' },
        {
          speaker: 'me',
          text: 'I understand. When I was student, I studied every night.',
          minor: { wrong: 'When I was student', right: 'When I was a student', bad: 'student', good: 'a student', rule: '관사' },
        },
        { speaker: 'npc', text: 'Really? Do you have any, um, tips?', face: 'base' },
        {
          speaker: 'me',
          text: "Take a break sometimes. Don't study too hardly.",
          issue: {
            type: 'expression',
            bad: 'too hardly',
            good: 'too hard',
            userText: "Take a break sometimes. Don't study too hardly.",
            fullCorrect: "Take a break sometimes. Don't study too hard.",
            koExplain: "아, 'hardly'는 '거의 ~않다'라는 뜻이라서요… 'too hard'라고 하면 돼요.",
          },
          pron: {
            word: 'hard',
            tip: "'hard'는 혀를 살짝 말아서 '하-ㄹ드'처럼 해봐요.",
            attempts: [
              { pron: 66, prosody: 72, fluency: 79, wordScore: 61 },
              { pron: 87, prosody: 83, fluency: 90, wordScore: 86 },
            ],
            praise: "Oh, um, that's perfect!",
          },
        },
        { speaker: 'npc', text: "Okay, I'll, um, take a coffee break then. Thanks for the advice!", face: 'happy', end: true },
      ],
      dream: [
        { speaker: 'npc', text: "Can I, um, tell you something? I've never told anyone.", face: 'base' },
        { speaker: 'me', text: "Sure. I'm listening." },
        { speaker: 'npc', text: "I want to be a doctor. But, uh, I'm scared I'm not smart enough.", face: 'sad' },
        {
          speaker: 'me',
          text: "Don't worry. You are enough smart.",
          issue: {
            type: 'expression',
            bad: 'enough smart',
            good: 'smart enough',
            userText: "Don't worry. You are enough smart.",
            fullCorrect: "Don't worry. You're smart enough.",
            koExplain: "아, 'enough'는 형용사 뒤에 와요. 'smart enough'라고 하면 돼요.",
          },
          pron: {
            word: 'enough',
            tip: "'enough'는 앞은 약하게, '너프'를 세게 해서 '이-너프'예요.",
            attempts: [
              { pron: 64, prosody: 70, fluency: 77, wordScore: 58 },
              { pron: 86, prosody: 82, fluency: 89, wordScore: 85 },
            ],
            praise: 'Wow, um, that was great!',
          },
        },
        { speaker: 'npc', text: 'Thank you. That, um, really means a lot to me.', face: 'happy' },
        {
          speaker: 'me',
          text: 'I think you will be a great doctor in someday.',
          minor: { wrong: 'a great doctor in someday', right: 'a great doctor someday', bad: 'in someday', good: 'someday', rule: '전치사' },
        },
        { speaker: 'npc', text: "I hope so! I'll, uh, keep working hard. Thanks, friend.", face: 'happy', end: true },
      ],
    },
  },
];
