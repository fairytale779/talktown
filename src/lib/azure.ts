// Azure Speech 연결 (M2): 서버에서 받은 단기 토큰으로 브라우저가 Azure에 직접 연결.
// 키가 설정되지 않았거나 연결이 안 되면 null/false를 돌려주고, 호출하는 쪽이 M1 방식(브라우저 TTS·스크립트 대사)으로 대체한다.

import type * as SDK from 'microsoft-cognitiveservices-speech-sdk';

export type SpeechStatus = 'unknown' | 'azure' | 'off' | 'passcode';

let status: SpeechStatus = 'unknown';
let listener: ((s: SpeechStatus) => void) | undefined;
export const onSpeechStatus = (fn: (s: SpeechStatus) => void) => {
  listener = fn;
  fn(status);
};
const setStatus = (s: SpeechStatus) => {
  if (s !== status) {
    status = s;
    listener?.(s);
  }
};
export const speechStatus = () => status;

/* ---------- SDK (용량이 커서 처음 쓸 때 불러옴) ---------- */
let sdkPromise: Promise<typeof SDK> | undefined;
const loadSdk = () => (sdkPromise ??= import('microsoft-cognitiveservices-speech-sdk'));

/* ---------- 토큰 ---------- */
const PASS_KEY = 'tt-passcode';
export const getPasscode = () => {
  try {
    return localStorage.getItem(PASS_KEY) ?? '';
  } catch {
    return '';
  }
};
export const setPasscode = (p: string) => {
  try {
    localStorage.setItem(PASS_KEY, p);
  } catch {
    /* noop */
  }
  token = undefined;
  offUntil = 0;
  setStatus('unknown');
};

let token: { value: string; region: string; exp: number } | undefined;
let offUntil = 0;
let inflight: Promise<typeof token> | undefined;

async function getToken() {
  if (token && Date.now() < token.exp) return token;
  if (Date.now() < offUntil || status === 'passcode') return undefined;
  inflight ??= (async () => {
    try {
      const r = await fetch('/api/speech-token', { method: 'POST', headers: { 'x-app-passcode': getPasscode() } });
      if (r.status === 401) {
        setStatus('passcode');
        return undefined;
      }
      if (!r.ok) throw new Error(`token ${r.status}`);
      const j = (await r.json()) as { token: string; region: string; expiresInSec: number };
      token = { value: j.token, region: j.region, exp: Date.now() + (j.expiresInSec - 30) * 1000 };
      setStatus('azure');
      return token;
    } catch (e) {
      console.info('[speech] Azure 사용 불가 → 기본 음성으로 대체', e);
      offUntil = Date.now() + 60_000; // 1분 뒤 다시 시도
      setStatus('off');
      return undefined;
    } finally {
      inflight = undefined;
    }
  })();
  return inflight;
}

async function speechConfig() {
  const t = await getToken();
  if (!t) return undefined;
  const sdk = await loadSdk();
  return { sdk, cfg: sdk.SpeechConfig.fromAuthorizationToken(t.value, t.region) };
}

/** Azure(음성 인식)를 지금 쓸 수 있는지 */
export async function azureAvailable() {
  return !!(await getToken());
}

/** 다른 API(/api/chat)가 401을 받았을 때 비밀번호 창 띄우기 */
export const requirePasscode = () => setStatus('passcode');

/** 앱 시작 시 미리 토큰과 SDK를 받아둬서 첫 발화 지연을 줄임 */
export function warmUp() {
  void speechConfig();
}

/* ---------- TTS ---------- */

export interface AzureVoice {
  voice: string;
  koVoice?: string;
  koRate?: string;
  pitch?: string;
  rate?: string;
}

const esc = (t: string) => t.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[m]!);

function ssml(text: string, lang: 'en-US' | 'ko-KR', v: AzureVoice) {
  const prosody = (inner: string) =>
    v.pitch || v.rate ? `<prosody${v.pitch ? ` pitch="${v.pitch}"` : ''}${v.rate ? ` rate="${v.rate}"` : ''}>${inner}</prosody>` : inner;
  const body = esc(text);
  if (lang === 'ko-KR' && v.koVoice) {
    // 한국어 설명: 한국어 원어민 음성, 높낮이 변형 없이 또박또박
    return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR"><voice name="${v.koVoice}"><prosody rate="${v.koRate ?? '-5%'}">${body}</prosody></voice></speak>`;
  }
  // Multilingual 음성은 <lang>으로 한국어를 같은 목소리로 읽음
  const inner = lang === 'ko-KR' ? `<lang xml:lang="ko-KR">${prosody(body)}</lang>` : prosody(body);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US"><voice name="${v.voice}">${inner}</voice></speak>`;
}

const audioCache = new Map<string, ArrayBuffer>();

/** 음성 합성 → mp3 데이터. 실패하면 undefined */
export async function synthesize(text: string, lang: 'en-US' | 'ko-KR', v: AzureVoice): Promise<ArrayBuffer | undefined> {
  const doc = ssml(text, lang, v);
  const hit = audioCache.get(doc);
  if (hit) return hit;
  const c = await speechConfig();
  if (!c) return undefined;
  const { sdk, cfg } = c;
  cfg.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;
  const synth = new sdk.SpeechSynthesizer(cfg, null); // null: 스피커로 바로 틀지 않고 데이터만 받음
  return new Promise((resolve) => {
    synth.speakSsmlAsync(
      doc,
      (r) => {
        synth.close();
        if (r.reason === sdk.ResultReason.SynthesizingAudioCompleted) {
          if (audioCache.size > 80) audioCache.delete(audioCache.keys().next().value as string);
          audioCache.set(doc, r.audioData);
          resolve(r.audioData);
        } else {
          console.warn('[tts] 합성 실패', r.errorDetails);
          resolve(undefined);
        }
      },
      (err) => {
        synth.close();
        console.warn('[tts] 합성 오류', err);
        resolve(undefined);
      },
    );
  });
}

/* ---------- 음성 인식 (누르고 말하기) ---------- */

export interface Listening {
  /** 손을 뗐을 때: 녹음을 끝내고 최종 인식 문장을 돌려줌 */
  stop: () => Promise<string>;
  /** 너무 짧게 눌렀을 때 등: 결과 없이 취소 */
  cancel: () => void;
}

/** 녹음 시작. Azure를 쓸 수 없으면 undefined */
export async function startListening(onPartial: (text: string) => void): Promise<Listening | undefined> {
  const c = await speechConfig();
  if (!c) return undefined;
  const { sdk, cfg } = c;
  cfg.speechRecognitionLanguage = 'en-US';
  // 말 사이 침묵을 넉넉히 기다림 (손을 뗄 때까지 한 문장으로 취급)
  cfg.setProperty(sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs, '1500');
  const rec = new sdk.SpeechRecognizer(cfg, sdk.AudioConfig.fromDefaultMicrophoneInput());
  const finals: string[] = [];
  let partial = '';
  rec.recognizing = (_s, e) => {
    partial = e.result.text;
    onPartial([...finals, partial].join(' '));
  };
  rec.recognized = (_s, e) => {
    if (e.result.reason === sdk.ResultReason.RecognizedSpeech && e.result.text) {
      finals.push(e.result.text);
      partial = '';
      onPartial(finals.join(' '));
    }
  };
  const started = new Promise<boolean>((res) =>
    rec.startContinuousRecognitionAsync(
      () => res(true),
      (err) => {
        console.warn('[stt] 시작 실패', err);
        res(false);
      },
    ),
  );
  let closed = false;
  const close = () => {
    if (!closed) {
      closed = true;
      rec.close();
    }
  };
  return {
    stop: async () => {
      if (!(await started)) {
        close();
        return '';
      }
      await new Promise<void>((res) => rec.stopContinuousRecognitionAsync(res, () => res()));
      close();
      return (finals.length ? finals.join(' ') : partial).trim();
    },
    cancel: () => {
      void started.then(() => rec.stopContinuousRecognitionAsync(close, close));
    },
  };
}

/** 마이크 권한 요청 (S03 말 걸기). 허용되면 true */
export async function ensureMicPermission(): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}
