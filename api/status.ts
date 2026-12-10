import { configStatus } from '../server/speechToken';

// Vercel 서버리스 함수: GET /api/status — 키 설정 여부만 (값은 내보내지 않음)

interface Res {
  status: (code: number) => Res;
  setHeader: (k: string, v: string) => void;
  json: (body: unknown) => void;
}

export default function handler(_req: unknown, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  const r = configStatus(process.env);
  res.status(r.status).json(r.body);
}
