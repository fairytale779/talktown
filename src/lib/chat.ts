import type { ChatReply, ChatRequest } from '../../server/chat';
import { getPasscode, requirePasscode } from './azure';

export type { ChatReply };

export type ChatResult =
  | { ok: true; data: ChatReply }
  | { ok: false; reason: 'off' | 'passcode' | 'busy' | 'error' };

/** NPC 대답 + 오류 판정 요청 (서버가 Claude API 호출) */
export async function chatTurn(req: ChatRequest): Promise<ChatResult> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 30_000);
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-passcode': getPasscode() },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (r.ok) return { ok: true, data: (await r.json()) as ChatReply };
    if (r.status === 401) {
      requirePasscode();
      return { ok: false, reason: 'passcode' };
    }
    if (r.status === 503 || r.status === 404) return { ok: false, reason: 'off' };
    if (r.status === 429) return { ok: false, reason: 'busy' };
    return { ok: false, reason: 'error' };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
