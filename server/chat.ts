import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { NPC_BY_ID } from '../src/data/npcs';
import { PLACES } from '../src/data/places';
import { checkPasscode, type Env, type Result } from './speechToken';

/**
 * NPC 대답 생성 + 사용자 발화 오류 판정 (SPEC 5장).
 * Vercel 함수(api/chat.ts)와 로컬 개발 서버(vite.config.ts)가 함께 쓴다.
 */

// 비용: Haiku 5.5 = 입력 $0.10 / 출력 $0.50 (100만 토큰당), 대화 1번 약 $0.003.
// 더 정교한 첨삭이 필요하면 'claude-sonnet-5-5'($2/$10)나 'claude-opus-5-5'($4/$20)로 바꿀 수 있음.
export const MODEL = 'claude-haiku-5-5';

export interface ChatRequest {
  npcId: string;
  topicId: string;
  affinity: number;
  turns: { speaker: 'npc' | 'me'; text: string }[];
  userText?: string; // 없으면 NPC가 대화를 시작
}

// SPEC 5-2 응답 스키마 (minor는 하이라이트용 bad/good 추가)
const REPLY_FORMAT = jsonSchemaOutputFormat({
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'face', 'issue', 'minor', 'end'],
  properties: {
    reply: { type: 'string' },
    face: { type: 'string', enum: ['base', 'happy', 'sad'] },
    issue: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          additionalProperties: false,
          required: ['type', 'bad', 'good', 'user_text', 'full_correct', 'ko_explain'],
          properties: {
            type: { type: 'string', enum: ['expression'] },
            bad: { type: 'string' },
            good: { type: 'string' },
            user_text: { type: 'string' },
            full_correct: { type: 'string' },
            ko_explain: { type: 'string' },
          },
        },
      ],
    },
    minor: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['wrong', 'right', 'bad', 'good', 'rule'],
        properties: {
          wrong: { type: 'string' },
          right: { type: 'string' },
          bad: { type: 'string' },
          good: { type: 'string' },
          rule: { type: 'string' },
        },
      },
    },
    end: { type: 'boolean' },
  },
} as const);

function systemPrompt(req: ChatRequest) {
  const npc = NPC_BY_ID[req.npcId];
  const place = PLACES.find((p) => p.id === npc.placeId)?.name ?? npc.placeId;
  const topic = npc.topics.find((t) => t.id === req.topicId)?.title ?? req.topicId;
  const p = npc.persona;
  return `You are ${npc.name}, a character in "Talk Town", a voice-only English conversation practice app for a Korean adult learner.

<situation>
Place: ${place}. Conversation topic chosen by the learner: ${topic}.
Friendship level with the learner: ${req.affinity}/5. The higher it is, the warmer and more personal you get.
</situation>

<persona>
Role: ${npc.role}
Personality: ${p.personality}
English speaking style: ${p.englishStyle}
Korean correction style: ${p.koreanStyle}
Example lines (tone reference only, don't reuse verbatim):
${p.examples.map((e) => `- ${e}`).join('\n')}
</persona>

<how_you_talk>
- Talk like a native speaker in casual everyday conversation: contractions, spoken phrasing, and your persona's attitude. Stay in character the whole time.
- Keep each reply to 1-2 short sentences. Your reply is read aloud by text-to-speech, so no emoji, markdown, stage directions or parenthetical asides.
- Stay on the topic and usually end with a question or prompt so the learner keeps talking. Adjust vocabulary to the learner's level.
- A conversation is about 6-10 turns in total. After the learner's 4th message, start steering toward a natural ending. By the learner's 6th message at the latest, say a natural closing line and set end=true. Set end=true only on a closing line.
</how_you_talk>

<judging_the_learner>
The learner's words come from speech recognition. Ignore capitalization, punctuation, filler words, and anything that looks like a mis-recognition or homophone; never correct those.

issue: a conversational expression a native speaker would find awkward or that changes the meaning, e.g. "I want that you make it less sweet" -> "Could you make it less sweet?", "This seat is empty?" -> "Is this seat taken?". You may also flag a grammatically fine sentence that is clearly too stiff for the situation when a natural alternative fits (e.g. "I would like to" -> "I'd love to"). At most one issue per turn, the most important one; otherwise null.
- user_text: the learner's sentence containing the problem, in their words. full_correct: that sentence said naturally.
- bad: the exact awkward words as they appear in user_text. good: the replacement words as they appear in full_correct.
- ko_explain: exactly ONE Korean sentence in your Korean correction style that says why and gives the natural English expression in quotes.
- When there is an issue, reply is what you say right after the learner repeats the corrected sentence: just continue the conversation naturally and don't mention the mistake in English.

minor: grammar slips where the meaning still gets through: articles, tense, subject-verb agreement, plurals, comparatives (e.g. "more sweet" -> "sweeter"). Don't list the issue again here.
- wrong / right: the short phrase before / after the fix. bad / good: the exact word(s) that changed, as they appear inside wrong / right. rule: a short Korean label such as "관사", "시제", "수일치", "비교급".

face: "sad" when there is an issue, "happy" when you react with enthusiasm, agreement or praise (including a warm closing), otherwise "base".
</judging_the_learner>`;
}

function userPrompt(req: ChatRequest) {
  const npc = NPC_BY_ID[req.npcId];
  const learnerCount = req.turns.filter((t) => t.speaker === 'me').length + (req.userText ? 1 : 0);
  const history = req.turns.map((t) => `${t.speaker === 'npc' ? npc.name : 'Learner'}: ${t.text}`).join('\n');
  if (!req.userText) {
    return `The learner just walked up to you. Start the conversation: greet them in character and open the topic. issue must be null, minor empty, end false.`;
  }
  return `<conversation_so_far>
${history || '(nothing yet)'}
</conversation_so_far>

This is the learner's message #${learnerCount}.
Learner just said: "${req.userText}"`;
}

export interface ChatReply {
  reply: string;
  face: 'base' | 'happy' | 'sad';
  issue: null | { type: 'expression'; bad: string; good: string; user_text: string; full_correct: string; ko_explain: string };
  minor: { wrong: string; right: string; bad: string; good: string; rule: string }[];
  end: boolean;
}

let client: Anthropic | undefined;
function getClient(env: Env) {
  // 배포: ANTHROPIC_API_KEY. 로컬: 키가 없으면 `ant auth login` 프로필을 SDK가 찾아 씀
  client ??= env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : new Anthropic();
  return client;
}

function validate(b: unknown): ChatRequest | undefined {
  const r = b as ChatRequest;
  if (!r || typeof r !== 'object' || !NPC_BY_ID[r.npcId] || typeof r.topicId !== 'string') return undefined;
  if (!Array.isArray(r.turns) || r.turns.length > 40) return undefined;
  if (r.userText !== undefined && (typeof r.userText !== 'string' || r.userText.length > 600)) return undefined;
  return { ...r, affinity: Math.max(0, Math.min(5, Number(r.affinity) || 0)) };
}

export async function chat(env: Env, passcode: string | undefined, body: unknown): Promise<Result> {
  if (!checkPasscode(env, passcode)) return { status: 401, body: { error: 'passcode' } };
  const req = validate(body);
  if (!req) return { status: 400, body: { error: 'bad_request' } };

  let anthropic: Anthropic;
  try {
    anthropic = getClient(env);
  } catch {
    return { status: 503, body: { error: 'not_configured' } };
  }

  // 응답 파싱 실패 시 1회 재요청 (SPEC 5-2)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await anthropic.beta.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: 'low', format: REPLY_FORMAT },
        system: systemPrompt(req),
        messages: [{ role: 'user', content: userPrompt(req) }],
      });
      if (res.stop_reason === 'refusal' || !res.parsed_output) continue;
      return { status: 200, body: res.parsed_output as unknown as Record<string, unknown> };
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) return { status: 503, body: { error: 'not_configured' } };
      if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: 'rate_limited' } };
      if (e instanceof Anthropic.APIError) {
        console.warn('[chat] API 오류', e.status, e.message);
        if (attempt === 1) return { status: 502, body: { error: 'api', status: e.status } };
        continue;
      }
      // 자격 증명이 아예 없을 때 SDK가 던지는 오류 등
      console.warn('[chat] 오류', e);
      return { status: 503, body: { error: 'not_configured' } };
    }
  }
  return { status: 502, body: { error: 'parse' } };
}
