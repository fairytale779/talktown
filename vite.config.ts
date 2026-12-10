import { defineConfig, loadEnv, type Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { configStatus, issueSpeechToken } from './server/speechToken';
import type { Result } from './server/speechToken';

/** Node 16에는 fetch가 없어 Anthropic SDK가 못 돎 → 로컬 개발에서만 undici로 채움 (Vercel은 Node 22) */
async function ensureFetch() {
  if (typeof globalThis.fetch === 'function') return;
  const u = await import('undici');
  Object.assign(globalThis, { fetch: u.fetch, Headers: u.Headers, Request: u.Request, Response: u.Response, FormData: u.FormData });
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', (c) => (s += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || 'null'));
      } catch {
        resolve(null);
      }
    });
  });
}

function send(res: ServerResponse, r: Result) {
  res.statusCode = r.status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(r.body));
}

/** 로컬 개발용 /api/* — 배포에서는 같은 코드가 Vercel 함수(api/)로 동작 */
function localApi(env: Record<string, string>): Plugin {
  const pass = (req: IncomingMessage) => {
    const p = req.headers['x-app-passcode'];
    return Array.isArray(p) ? p[0] : p;
  };
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/status', (_req, res) => send(res, configStatus(env)));
      server.middlewares.use('/api/speech-token', async (req, res) => {
        if (req.method !== 'POST') return send(res, { status: 405, body: {} });
        send(res, await issueSpeechToken(env, pass(req)));
      });
      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') return send(res, { status: 405, body: {} });
        await ensureFetch();
        const { chat } = await import('./server/chat');
        send(res, await chat(env, pass(req), await readJson(req)));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // VITE_ 접두사 없는 변수까지 읽지만, 서버 미들웨어에서만 쓰고 프론트 번들에는 들어가지 않음
  const env = loadEnv(mode, process.cwd(), '');
  const https = mode === 'https'; // npm run dev:https → 폰에서 마이크 테스트용 자체 서명 HTTPS
  return {
    plugins: [react(), localApi(env), ...(https ? [basicSsl()] : [])],
    server: { host: true, port: 5173 },
  };
});
