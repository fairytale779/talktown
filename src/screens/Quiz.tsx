import { useEffect, useRef, useState } from 'react';
import { activeReviews, useStore } from '../store';
import type { Face, ReviewItem } from '../data/types';
import Character from '../components/Character';
import { CloseIcon, MicIcon, PlayIcon, Waves } from '../components/icons';
import { useSpeech } from '../lib/useSpeech';
import { wait } from '../lib/util';
import { GRADUATE_STREAK, QUIZ_MAX } from '../data/places';

const MOCHI = 'mochi';

interface QuizView {
  type: string;
  inst: string;
  prompt: React.ReactNode; // 화면에 보이는 문제
  listen: string; // ▶ 로 들려줄 문장
  answer: React.ReactNode;
}

/** 항목 종류에 맞는 퀴즈 유형 (SPEC 4장 S08). '다시 말하기'(한국어 뜻 → 영어)는 M5에서 번역 데이터와 함께 추가 */
function viewOf(r: ReviewItem): QuizView {
  if (r.kind === 'pronunciation') {
    return { type: '발음 재도전', inst: '이 단어를 또박또박 발음해봐.', prompt: r.userText, listen: r.correct, answer: <><b>{r.correct}</b> 발음 통과!</> };
  }
  if (r.kind === 'minor' && r.highlight) {
    const i = r.correct.indexOf(r.highlight.good);
    const prompt =
      i < 0 ? r.correct : (
        <>
          {r.correct.slice(0, i)}
          <span className="blank" />
          {r.correct.slice(i + r.highlight.good.length)}
        </>
      );
    return {
      type: '빈칸 말하기',
      inst: `빈칸에 들어갈 말만 말해봐. (예전에 "${r.highlight.bad}"라고 했어)`,
      prompt,
      listen: r.userText,
      answer: <b>{r.highlight.good}</b>,
    };
  }
  return { type: '고쳐 말하기', inst: '이 문장을 자연스럽게 고쳐서 말해봐.', prompt: r.userText, listen: r.userText, answer: <b>{r.correct}</b> };
}

/** S08 복습 퀴즈 (진행자 Mochi) */
export default function Quiz() {
  const reviews = useStore((s) => s.reviews);
  const setStreak = useStore((s) => s.setStreak);
  const quizBack = useStore((s) => s.quizBack);
  const go = useStore((s) => s.go);
  const { speaking, say, stop, alive } = useSpeech();

  // 시작할 때의 미졸업 항목으로 문제 고정 (최대 10문항)
  const ids = useRef(activeReviews(reviews).slice(0, QUIZ_MAX).map((r) => r.id)).current;
  const [qi, setQi] = useState(0);
  const [face, setFace] = useState<Face>('base');
  const [line, setLine] = useState('같이 복습하자~ 천천히 해도 돼~');
  const [answered, setAnswered] = useState(false);
  const [listening, setListening] = useState(false);
  const [done, setDone] = useState(false);

  const item = reviews.find((r) => r.id === ids[qi]);
  const v = item ? viewOf(item) : null;

  useEffect(() => {
    const t = setTimeout(() => say(qi === 0 ? "Let's review together~" : 'Next one~', 'en-US', MOCHI), 300);
    return () => clearTimeout(t);
  }, [qi, say]);

  const exit = () => {
    stop();
    go(quizBack === 'village' ? 'village' : 'place');
  };

  const answer = async () => {
    if (!item) return;
    setListening(true);
    await wait(1400); // M1: 녹음 흉내 + 항상 정답. M5에서 음성 인식 + LLM 정답 판정
    if (!alive.current) return;
    setListening(false);
    const streak = item.streak + 1;
    setStreak(item.id, streak);
    setAnswered(true);
    setFace('happy');
    setLine(streak >= GRADUATE_STREAK ? '졸업이야! 이제 완전 내 거네~' : '잘했어~ 맞았어!');
    await say('Good job~', 'en-US', MOCHI);
  };

  const next = async () => {
    if (qi < ids.length - 1) {
      setQi(qi + 1);
      setAnswered(false);
      setFace('base');
      setLine('다음 거 해볼까~');
      return;
    }
    setDone(true);
    setFace('happy');
    setLine('오늘 복습 끝! 내일 또 하자~');
    await say('See you tomorrow~', 'en-US', MOCHI);
    if (alive.current) exit();
  };

  if (!item || !v) {
    return (
      <section className="scr" aria-label="복습 퀴즈" style={{ alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Character npc={MOCHI} face="happy" size={96} />
        <div>복습할 항목이 없어~</div>
        <button className="btn sec" onClick={exit}>
          돌아가기
        </button>
      </section>
    );
  }

  const streakNow = item.streak;

  return (
    <section className="scr" aria-label="복습 퀴즈" style={{ gap: 14 }}>
      <div className="top">
        <button className="ic" aria-label="닫기" onClick={exit}>
          <CloseIcon />
        </button>
        <div style={{ flex: 1, display: 'flex', gap: 4 }}>
          {ids.map((_, i) => (
            <i key={i} className={'seg' + (i <= qi ? ' on' : '')} />
          ))}
        </div>
        <span className="en" style={{ fontSize: 12, color: 'var(--sub)' }}>
          {qi + 1}/{ids.length}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        <div className="halo" style={{ width: 86, height: 86 }}>
          <Character npc={MOCHI} face={face} size={74} speaking={speaking === 'main'} />
        </div>
        <div className="qsay">{line}</div>
      </div>

      <span className="label-chip" style={{ fontSize: 12 }}>
        {v.type}
      </span>
      <div className="card" style={{ padding: '16px 14px', gap: 12 }}>
        <span style={{ fontSize: 13, color: 'var(--sub)' }}>{v.inst}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ic" aria-label="문제 듣기" style={{ background: 'var(--c2)' }} onClick={() => say(v.listen, 'en-US', MOCHI)}>
            <PlayIcon />
          </button>
          <span className="en" style={{ fontSize: 17, lineHeight: 1.4 }}>
            {v.prompt}
          </span>
        </div>
        {answered && <div className="it">정답: {v.answer}</div>}
      </div>

      <div className="card" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--sub)' }}>
          이 표현 연속 정답{' '}
          <b style={{ color: 'var(--ink)' }}>
            {streakNow} / {GRADUATE_STREAK}
          </b>
        </span>
        <span style={{ display: 'flex', gap: 5 }}>
          {Array.from({ length: GRADUATE_STREAK }, (_, i) => (
            <i key={i} className={'pp' + (i < streakNow ? ' mint' : '')} />
          ))}
        </span>
      </div>

      <div className="micwrap" style={{ marginTop: 'auto' }}>
        <Waves on={listening} />
        <button className={'mic' + (listening ? ' lis' : '')} aria-label="답변 녹음" disabled={answered || listening || done} onClick={answer}>
          <MicIcon />
        </button>
        <span className="ml">{listening ? '듣고 있어요…' : answered ? '정답!' : '눌러서 답하기'}</span>
      </div>
      {answered ? (
        <button className="btn sec" disabled={done} onClick={next}>
          {qi < ids.length - 1 ? '다음 문제' : '복습 끝내기'}
        </button>
      ) : (
        <button className="link" style={{ padding: 4 }} disabled={listening} onClick={next}>
          건너뛰기
        </button>
      )}
    </section>
  );
}
