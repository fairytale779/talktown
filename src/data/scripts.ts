import type { ScriptTurn } from './types';

/**
 * 연습 모드(정해진 대사) 대본 — 기존 NPC의 나머지 주제.
 * 키: npcId → topicId. 새 NPC는 npcs.ts의 scripts에 바로 넣어도 됨.
 * 각 대본은 사소한 실수(minor) 1개 + 즉시 첨삭(issue) 1개 정도로 구성.
 */
export const EXTRA_SCRIPTS: Record<string, Record<string, ScriptTurn[]>> = {
  emma: {
    weather: [
      { speaker: 'npc', text: 'Ugh, can you believe this rain? I totally forgot my umbrella today!', face: 'sad' },
      { speaker: 'me', text: 'Me too. The weather is so bad today.' },
      { speaker: 'npc', text: 'Right?! Do you like rainy days, or do you hate them like me?', face: 'base' },
      {
        speaker: 'me',
        text: 'I like rainy day. It makes me calm.',
        minor: { wrong: 'I like rainy day', right: 'I like rainy days', bad: 'rainy day', good: 'rainy days', rule: '복수형' },
      },
      { speaker: 'npc', text: "Aww, that's actually really nice. Cozy vibes, right?", face: 'happy' },
      {
        speaker: 'me',
        text: 'Yes. I want to drink hot coffee and see the rain.',
        issue: {
          type: 'expression',
          bad: 'see the rain',
          good: 'watch the rain',
          userText: 'Yes. I want to drink hot coffee and see the rain.',
          fullCorrect: 'I want to drink hot coffee and watch the rain.',
          koExplain: "앗, 비 내리는 걸 가만히 바라볼 땐 'see'보다 'watch the rain'이 자연스러워~",
        },
        pron: {
          word: 'watch',
          tip: "'watch'는 '와치'가 아니라 입을 동그랗게 '워-치'! 한 번 더 해봐~",
          attempts: [
            { pron: 66, prosody: 72, fluency: 80, wordScore: 60 },
            { pron: 87, prosody: 84, fluency: 90, wordScore: 85 },
          ],
          praise: "Yes! That's it!",
        },
      },
      { speaker: 'npc', text: 'Oh my gosh, same! Okay, one hot latte coming up for the rainy day club!', face: 'happy', end: true },
    ],
    weekend: [
      { speaker: 'npc', text: "Okay, can I tell you a secret? This weekend I'm going to my first concert ever!", face: 'happy' },
      {
        speaker: 'me',
        text: 'Wow! Which singer you will see?',
        issue: {
          type: 'expression',
          bad: 'Which singer you will see?',
          good: 'Who are you going to see?',
          userText: 'Wow! Which singer you will see?',
          fullCorrect: 'Wow! Who are you going to see?',
          koExplain: "앗, 질문할 땐 순서가 바뀌어야 해! 'Who are you going to see?'라고 하면 완벽해~",
        },
        pron: {
          word: 'going',
          tip: "'going' 끝의 '-ng'를 콧소리로 살짝 남겨봐! '고잉'보다 '고우잉'~",
          attempts: [
            { pron: 65, prosody: 70, fluency: 76, wordScore: 62 },
            { pron: 89, prosody: 85, fluency: 90, wordScore: 88 },
          ],
          praise: 'Perfect! So natural!',
        },
      },
      { speaker: 'npc', text: "My favorite band! I've been waiting for, like, a whole year! What about you? Any plans?", face: 'base' },
      { speaker: 'me', text: 'I will go hiking with my family on Saturday.' },
      { speaker: 'npc', text: 'Ooh, that sounds amazing! Which mountain?', face: 'happy' },
      {
        speaker: 'me',
        text: 'Bukhansan. It is very famous mountain in Seoul.',
        minor: { wrong: 'It is very famous mountain', right: 'It is a very famous mountain', bad: 'very', good: 'a very', rule: '관사' },
      },
      { speaker: 'npc', text: "No way, I've seen pictures! Okay, we both have to share photos on Monday. Deal?", face: 'happy', end: true },
    ],
  },
  ryan: {
    noise: [
      { speaker: 'npc', text: 'Ugh. That blender. Every five minutes.', face: 'sad' },
      { speaker: 'me', text: "Yes, it is very loud. I can't focus." },
      { speaker: 'npc', text: "Same. I'm trying to work here. You studying?", face: 'base' },
      {
        speaker: 'me',
        text: 'No, I am reading book.',
        minor: { wrong: 'I am reading book', right: 'I am reading a book', bad: 'book', good: 'a book', rule: '관사' },
      },
      { speaker: 'npc', text: 'Hm. Good luck with that. The music is loud too.', face: 'base' },
      {
        speaker: 'me',
        text: 'Maybe we should ask them to make the music small.',
        issue: {
          type: 'expression',
          bad: 'make the music small',
          good: 'turn the music down',
          userText: 'Maybe we should ask them to make the music small.',
          fullCorrect: 'Maybe we should ask them to turn the music down.',
          koExplain: "틀렸어. 소리 줄이는 건 'turn the music down'. 다시.",
        },
        pron: {
          word: 'down',
          tip: "'down'을 '다운'으로 끊지 마. '다-운' 길게. 다시.",
          attempts: [
            { pron: 63, prosody: 69, fluency: 77, wordScore: 57 },
            { pron: 85, prosody: 81, fluency: 88, wordScore: 84 },
          ],
          praise: 'Yeah. Better.',
        },
      },
      { speaker: 'npc', text: "...Fine. Good idea. I'll ask. Thanks.", face: 'happy', end: true },
    ],
    secret: [
      { speaker: 'npc', text: 'Hey. ...You come here a lot. Can I tell you something?', face: 'base' },
      { speaker: 'me', text: 'Sure. What is it?' },
      { speaker: 'npc', text: "I'm not just a customer. I'm writing a book here. A mystery novel.", face: 'base' },
      {
        speaker: 'me',
        text: 'Really? It sounds so interested!',
        minor: { wrong: 'It sounds so interested', right: 'It sounds so interesting', bad: 'interested', good: 'interesting', rule: '형용사' },
      },
      { speaker: 'npc', text: "Don't tell anyone. Emma would never stop talking about it.", face: 'base' },
      {
        speaker: 'me',
        text: "Don't worry. I will keep it secretly.",
        issue: {
          type: 'expression',
          bad: 'keep it secretly',
          good: 'keep it a secret',
          userText: "Don't worry. I will keep it secretly.",
          fullCorrect: "Don't worry. I'll keep it a secret.",
          koExplain: "아니. 'keep it a secret'이야. 다시.",
        },
        pron: {
          word: 'secret',
          tip: "'secret'은 '시크릿' 말고 '씨-크릿'. 앞을 길게. 다시.",
          attempts: [
            { pron: 64, prosody: 70, fluency: 74, wordScore: 59 },
            { pron: 86, prosody: 83, fluency: 87, wordScore: 85 },
          ],
          praise: 'Good. ...Thanks.',
        },
      },
      { speaker: 'npc', text: "Hm. ...You're alright. Maybe I'll put you in the book.", face: 'happy', end: true },
    ],
  },
  lily: {
    today: [
      { speaker: 'npc', text: 'Guess what! I went to the zoo today! Did you go to the zoo?', face: 'happy' },
      {
        speaker: 'me',
        text: 'No, I did not. I go to work today.',
        minor: { wrong: 'I go to work today', right: 'I went to work today', bad: 'go', good: 'went', rule: '시제' },
      },
      { speaker: 'npc', text: 'Work? Why? Is work fun? I saw a giraffe! It was sooo tall!', face: 'base' },
      {
        speaker: 'me',
        text: 'Wow! How much tall was it?',
        issue: {
          type: 'expression',
          bad: 'How much tall',
          good: 'How tall',
          userText: 'Wow! How much tall was it?',
          fullCorrect: 'Wow! How tall was it?',
          koExplain: "음~ 키를 물어볼 땐 'How tall'이라고 하는 거래요! 같이 해봐요!",
        },
        pron: {
          word: 'tall',
          tip: "'tall'은 '톨'보다 입을 크게 벌려서 '터-ㄹ'처럼 해봐요!",
          attempts: [
            { pron: 67, prosody: 74, fluency: 82, wordScore: 61 },
            { pron: 90, prosody: 86, fluency: 92, wordScore: 89 },
          ],
          praise: 'Yay! You did it!',
        },
      },
      { speaker: 'npc', text: 'Taller than my daddy! Taller than a house! Do you like giraffes?', face: 'happy' },
      { speaker: 'me', text: 'Yes, I like giraffes. They are so cute.' },
      { speaker: 'npc', text: "Me too! Next time, let's go to the zoo together! Bye bye!", face: 'happy', end: true },
    ],
    secret: [
      { speaker: 'npc', text: 'Psst! Come here! I have a secret. Can you keep a secret?', face: 'base' },
      { speaker: 'me', text: 'Of course. I promise.' },
      { speaker: 'npc', text: 'I have a secret friend. He is a cat! He lives behind the cafe!', face: 'happy' },
      {
        speaker: 'me',
        text: 'Really? What is the name of him?',
        minor: { wrong: 'What is the name of him', right: 'What is his name', bad: 'the name of him', good: 'his name', rule: '소유격' },
      },
      { speaker: 'npc', text: "Mr. Whiskers! I give him milk every day. Shh! Don't tell my mom!", face: 'base' },
      {
        speaker: 'me',
        text: "Okay. But cats can't drink milk so much.",
        issue: {
          type: 'expression',
          bad: "can't drink milk so much",
          good: "shouldn't drink too much milk",
          userText: "Okay. But cats can't drink milk so much.",
          fullCorrect: "Okay. But cats shouldn't drink too much milk.",
          koExplain: "음~ '~하면 안 돼요'는 'shouldn't'라고 하는 거래요! 같이 해봐요!",
        },
        pron: {
          word: "shouldn't",
          tip: "'shouldn't'의 d는 살짝 삼키듯이 '슈든트'! 다시 해봐요!",
          attempts: [
            { pron: 62, prosody: 70, fluency: 75, wordScore: 56 },
            { pron: 86, prosody: 84, fluency: 89, wordScore: 84 },
          ],
          praise: "Wow! You're so smart!",
        },
      },
      { speaker: 'npc', text: "Oh no! Really? Okay, I'll give him water then! You're a good friend!", face: 'happy', end: true },
    ],
  },
};
