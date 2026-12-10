import { NPC_BY_ID } from '../data/npcs';

// M1: 브라우저 기본 TTS. M2에서 Azure Neural TTS로 교체 (같은 speak() 인터페이스 유지).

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

function pickVoice(lang: Lang) {
  try {
    return speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').startsWith(lang)) ?? null;
  } catch {
    return null;
  }
}

export function cancelSpeech() {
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
export function speak(text: string, lang: Lang, npcId: string): Promise<void> {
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
      u.pitch = cfg.pitch;
      u.rate = lang === 'ko-KR' ? Math.min(cfg.rate, 1.05) : cfg.rate;
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    } catch {
      setTimeout(done, ms);
    }
  });
}
