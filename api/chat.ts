import { chat } from '../server/chat';

// Vercel 서버리스 함수: POST /api/chat
// 환경 변수(ANTHROPIC_API_KEY, APP_PASSCODE)는 Vercel 프로젝트 설정에 넣는다.

interface Req {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface Res {
  status: (code: number) => Res;
  setHeader: (k: string, v: string) => void;
  json: (body: unknown) => void;
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const pass = req.headers['x-app-passcode'];
  const r = await chat(process.env, Array.isArray(pass) ? pass[0] : pass, req.body);
  res.status(r.status).json(r.body);
}
