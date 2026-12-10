import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { issueSpeechToken } from './server/speechToken';

/** 로컬 개발용 /api/* — 배포에서는 같은 코드가 Vercel 함수(api/)로 동작 */
function localApi(env: Record<string, string>): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/speech-token', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        const pass = req.headers['x-app-passcode'];
        const r = await issueSpeechToken(env, Array.isArray(pass) ? pass[0] : pass);
        res.statusCode = r.status;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(r.body));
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
