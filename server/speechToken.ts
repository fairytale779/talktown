import https from 'node:https';

/**
 * Azure Speech 단기 토큰(10분) 발급.
 * 키는 서버 환경 변수에만 있고, 브라우저는 이 토큰으로 Azure에 직접 연결한다.
 * Vercel 함수(api/speech-token.ts)와 로컬 개발 서버(vite.config.ts)가 함께 쓴다.
 */

export type Env = Record<string, string | undefined> & {
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;
  APP_PASSCODE?: string;
};

export interface Result {
  status: number;
  body: Record<string, unknown>;
}

function post(url: string, headers: Record<string, string>): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'POST', headers: { 'Content-Length': '0', ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (text += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, text }));
    });
    req.on('error', reject);
    req.setTimeout(8000, () => req.destroy(new Error('timeout')));
    req.end();
  });
}

/** 접속 비밀번호: APP_PASSCODE가 설정돼 있을 때만 검사 (로컬 개발은 비워둬도 됨) */
export function checkPasscode(env: Env, given: string | undefined): boolean {
  return !env.APP_PASSCODE || given === env.APP_PASSCODE;
}

/** 어떤 키가 설정돼 있는지 (값은 절대 내보내지 않고 있음/없음만) */
export function configStatus(env: Env): Result {
  return {
    status: 200,
    body: {
      azure: !!(env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION),
      claude: !!env.ANTHROPIC_API_KEY,
    },
  };
}

export async function issueSpeechToken(env: Env, passcode: string | undefined): Promise<Result> {
  if (!checkPasscode(env, passcode)) return { status: 401, body: { error: 'passcode' } };
  const key = env.AZURE_SPEECH_KEY;
  const region = env.AZURE_SPEECH_REGION;
  if (!key || !region) return { status: 503, body: { error: 'not_configured' } };
  try {
    const r = await post(`https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
      'Ocp-Apim-Subscription-Key': key,
    });
    if (r.status !== 200) return { status: 502, body: { error: 'azure', status: r.status } };
    return { status: 200, body: { token: r.text, region, expiresInSec: 540 } };
  } catch (e) {
    return { status: 502, body: { error: 'network', message: String(e) } };
  }
}
