import { NPC_BY_ID } from '../data/npcs';
import { synthesize } from './azure';

// NPC 음성: Azure Neural TTS(NPC별 목소리)를 우선 쓰고, 못 쓰면 브라우저 기본 TTS로 대체.

export type Lang = 'en-US' | 'ko-KR';

let muted = false;
export const setMuted = (m: boolean) => {
  muted = m;
  if (m) cancelSpeech();
};

let ctx: AudioContext | undefined;
const getCtx = () => {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx = new AC();
  }
  return ctx;
};

/** 사용자 탭 직후 호출 → 모바일 오디오 잠금 해제 */
export function unlockAudio() {
  try {
    const c = getCtx();
    if (c && c.state === 'suspended') void c.resume();
    // iOS 사파리: 첫 탭 안에서 빈 발화를 한 번 해야 이후 TTS가 나옴
    if ('speechSynthesis' in window) {
      speechSynthesis.getVoices();
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      speechSynthesis.speak(u);
    }
  } catch {
    /* noop */
  }
}

export const audioUnlocked = () => getCtx()?.state === 'running';

/** '띠링~' 문 종소리 */
export function chime() {
  try {
    const c = getCtx();
    if (!c || muted) return;
    (
      [
        [1568, 0],
        [2093, 0.13],
      ] as const
    ).forEach(([fq, d]) => {
      const o = c.createOscillator();
      const g = c.createGain();
      const t = c.currentTime + d;
      o.type = 'sine';
      o.frequency.value = fq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 1.4);
    });
  } catch {
    /* noop */
  }
}

/** 기기 음성 중 가장 자연스러운 것: Natural/Neural/Online/Google/Premium 등이 붙은 음성을 우선 */
const QUALITY = /natural|neural|online|google|premium|enhanced|siri/i;
function pickVoice(lang: Lang) {
  try {
    const same = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith(lang));
    return same.find((v) => QUALITY.test(v.name)) ?? same.find((v) => !v.localService) ?? same[0] ?? null;
  } catch {
    return null;
  }
}

export function cancelSpeech() {
  playId++;
  stopSource();
  try {
    speechSynthesis.cancel();
  } catch {
    /* noop */
  }
}

/**
 * NPC 목소리로 말하기. 끝나면 resolve.
 * 소리를 끈 상태거나 TTS가 없으면 글자 수에 비례한 시간만큼 기다린다(입 모양 애니메이션용).
 */
export async function speak(text: string, lang: Lang, npcId: string): Promise<void> {
  const id = ++playId;
  stopSource();
  const az = NPC_BY_ID[npcId]?.voice.azure;
  if (!muted && az) {
    const data = await synthesize(text.replace(/~/g, ''), lang, az);
    if (id !== playId) return; // 합성 중에 취소됨
    if (data && (await playMp3(data, id))) return;
  }
  if (id !== playId) return;
  return browserSpeak(text, lang, npcId);
}

/* ---------- Azure 음성 재생 (AudioContext) ---------- */

let playId = 0;
let source: AudioBufferSourceNode | undefined;
let sourceDone: (() => void) | undefined;

function stopSource() {
  try {
    source?.stop();
  } catch {
    /* noop */
  }
  source = undefined;
  sourceDone?.();
  sourceDone = undefined;
}

/** mp3 재생. 끝까지 재생(또는 취소)되면 true, 재생 자체가 안 되면 false */
async function playMp3(data: ArrayBuffer, id: number): Promise<boolean> {
  const c = getCtx();
  if (!c) return false;
  try {
    if (c.state === 'suspended') await c.resume();
    const buf = await c.decodeAudioData(data.slice(0));
    if (id !== playId) return true;
    return await new Promise<boolean>((resolve) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.connect(c.destination);
      source = s;
      sourceDone = () => resolve(true);
      s.onended = () => {
        if (source === s) {
          source = undefined;
          sourceDone = undefined;
        }
        resolve(true);
      };
      s.start();
    });
  } catch (e) {
    console.warn('[tts] 재생 실패', e);
    return false;
  }
}

/* ---------- 브라우저 기본 TTS (Azure를 못 쓸 때) ---------- */

function browserSpeak(text: string, lang: Lang, npcId: string): Promise<void> {
  return new Promise((resolve) => {
    const clean = text.replace(/~/g, '');
    const ms = Math.max(1100, clean.length * (lang === 'ko-KR' ? 110 : 62));
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      resolve();
    };
    const guard = setTimeout(done, ms + 2500); // onend가 안 오는 브라우저 대비
    if (muted || !('speechSynthesis' in window)) {
      setTimeout(done, ms);
      return;
    }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = lang;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      const cfg = NPC_BY_ID[npcId]?.voice ?? { pitch: 1, rate: 1 };
      // 한국어 설명은 알아듣기 쉬운 게 우선: 높낮이를 바꾸지 않고 살짝 천천히
      u.pitch = lang === 'ko-KR' ? 1 : cfg.pitch;
      u.rate = lang === 'ko-KR' ? 0.95 : cfg.rate;
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    } catch {
      setTimeout(done, ms);
    }
  });
}
