import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { NPC_BY_ID } from '../data/npcs';
import type { Face, Issue, ReviewItem, ScriptedPronunciation, ScriptTurn, Session } from '../data/types';
import Character from '../components/Character';
import { Mark, MicIcon, SpeakerIcon, Waves } from '../components/icons';
import { useSpeech } from '../lib/useSpeech';
import { mmss, uid, wait } from '../lib/util';
import { startListening, type Listening } from '../lib/azure';
import { MAX_TRIES, PASS_SCORE } from '../data/places';

type MicState = 'off' | 'ready' | 'listening';
interface LogItem {
  id: string;
  speaker: 'npc' | 'me';
  text: string;
  saved?: boolean; // 리포트에 저장됨 배지
}

const MIN_HOLD_MS = 350;

/** S04 음성 대화 (+ S05 즉시 첨삭, S06 따라 말하기 오버레이) */
export default function Talk() {
  const talk = useStore((s) => s.talk)!;
  const subtitles = useStore((s) => s.profile.subtitles);
  const setProfile = useStore((s) => s.setProfile);
  const addReview = useStore((s) => s.addReview);
  const finishSession = useStore((s) => s.finishSession);
  const showToast = useStore((s) => s.showToast);

  const npc = NPC_BY_ID[talk.npcId];
  const topic = npc.topics.find((t) => t.id === talk.topicId)!;
  const script: ScriptTurn[] = npc.script ?? [];

  const { speaking, say, stop, alive } = useSpeech();
  const [face, setFace] = useState<Face>('base');
  const [log, setLog] = useState<LogItem[]>([]);
  const [mic, setMic] = useState<MicState>('off');
  const [label, setLabel] = useState('상대가 말하는 중…');
  const [sec, setSec] = useState(0);
  const [overlay, setOverlay] = useState<null | { kind: 'corr' | 'rep'; issue: Issue; pron?: ScriptedPronunciation }>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const speech = useStore((s) => s.speech);
  const readyLabel = speech === 'azure' ? '누르고 있는 동안 말하기' : '누르고 있는 동안 말하기 · 연습 모드(정해진 대사)';
  const [partial, setPartial] = useState('');
  const readyLabelRef = useRef(readyLabel);
  readyLabelRef.current = readyLabel;
  const listening = useRef<Promise<Listening | undefined>>();
  const step = useRef(0);
  const holdStart = useRef(0);
  const finished = useRef(false);
  const secRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const session = useRef<Session>({
    id: uid(),
    npcId: npc.id,
    topic: topic.title,
    startedAt: new Date().toISOString(),
    turns: [],
    expressionIds: [],
    minorIds: [],
    pronunciationIds: [],
  });

  /* 경과 시간 */
  useEffect(() => {
    const t = setInterval(() => {
      secRef.current += 1;
      setSec(secRef.current);
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: 1e6, behavior: 'smooth' });
  }, [log, partial]);

  // 녹음 중에 화면을 벗어나면 마이크 닫기
  useEffect(() => () => void listening.current?.then((l) => l?.cancel()), []);

  const push = (item: Omit<LogItem, 'id'>) => {
    const id = uid();
    setLog((l) => [...l, { ...item, id }]);
    return id;
  };

  const finish = useCallback(
    (completed: boolean) => {
      if (finished.current) return;
      finished.current = true;
      stop();
      finishSession({ ...session.current, endedAt: new Date().toISOString(), completed }, secRef.current);
    },
    [finishSession, stop],
  );

  /** 현재 단계가 NPC 차례면 말하게 하고, 내 차례가 되면 마이크를 켠다 */
  const runNpc = useCallback(async () => {
    while (alive.current && !finished.current) {
      const st = script[step.current];
      if (!st) {
        setMic('off');
        setLabel('대화가 끝났어요');
        return;
      }
      if (st.speaker !== 'npc') break;
      setMic('off');
      setLabel('상대가 말하는 중…');
      setFace(st.face);
      push({ speaker: 'npc', text: st.text });
      session.current.turns.push({ speaker: 'npc', text: st.text, face: st.face });
      await say(st.text, 'en-US', npc.id);
      step.current += 1;
      if (st.end) {
        setLabel('대화가 끝났어요');
        await wait(1200);
        if (alive.current) finish(true);
        return;
      }
    }
    if (!alive.current || finished.current) return;
    setFace('base');
    setMic('ready');
    setLabel(readyLabelRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish, npc.id, say, script]);

  useEffect(() => {
    const t = setTimeout(runNpc, 500);
    return () => clearTimeout(t);
  }, [runNpc]);

  /**
   * 내 발화 처리. heard = 실제 음성 인식 결과(Azure).
   * 인식 결과가 없으면(Azure 미연결) 스크립트의 내 대사를 쓴다.
   * M2까지는 첨삭·사소한 실수 판단이 스크립트 기준이고, M3에서 Claude 판정으로 바뀐다.
   */
  const handleUtterance = async (heard?: string) => {
    const st = script[step.current];
    if (!st || st.speaker !== 'me') return;
    step.current += 1;
    setMic('off');
    setLabel('');
    const said = heard || st.text;
    const bubbleId = push({ speaker: 'me', text: said });
    session.current.turns.push({ speaker: 'me', text: said });

    if (st.minor) {
      const item: ReviewItem = {
        id: uid(),
        kind: 'minor',
        npcId: npc.id,
        userText: st.minor.wrong,
        correct: st.minor.right,
        highlight: { bad: st.minor.bad, good: st.minor.good },
        streak: 0,
        createdAt: new Date().toISOString(),
      };
      addReview(item);
      session.current.minorIds.push(item.id);
      setLog((l) => l.map((b) => (b.id === bubbleId ? { ...b, saved: true } : b)));
      setFace('happy');
      await wait(500);
    }
    if (st.issue) {
      setFace('sad');
      await wait(700);
      if (alive.current) setOverlay({ kind: 'corr', issue: st.issue, pron: st.pron });
      return;
    }
    if (alive.current) void runNpc();
  };

  const micDown = (e: React.PointerEvent | React.KeyboardEvent) => {
    if (mic !== 'ready') return;
    if ('pointerId' in e) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    holdStart.current = Date.now();
    stop(); // 다시 듣기 재생 중이면 끊기
    setMic('listening');
    setLabel('듣고 있어요… 손을 떼면 전송');
    listening.current = startListening((t) => alive.current && setPartial(t));
  };
  const micUp = async () => {
    if (mic !== 'listening') return;
    const pending = listening.current;
    listening.current = undefined;
    if (Date.now() - holdStart.current < MIN_HOLD_MS) {
      void pending?.then((l) => l?.cancel());
      setPartial('');
      setMic('ready');
      setLabel(readyLabel);
      showToast('버튼을 누른 채로 말해주세요');
      return;
    }
    setMic('off');
    setLabel('알아듣는 중…');
    const l = await pending;
    const heard = l ? await l.stop() : undefined;
    if (!alive.current) return;
    setPartial('');
    if (l && !heard) {
      setMic('ready');
      setLabel(readyLabel);
      showToast('잘 못 들었어요. 다시 말해주세요');
      return;
    }
    void handleUtterance(heard);
  };

  const backFromOverlay = () => {
    stop();
    setOverlay(null);
    setFace('base');
    setTimeout(() => alive.current && runNpc(), 400);
  };

  const subtitleText = (t: string) => (subtitles ? t : '(음성만 재생 중)');

  return (
    <section className="scr" aria-label="음성 대화">
      <div className="top">
        <button className="pill" onClick={() => setConfirmEnd(true)}>
          종료
        </button>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>
            {npc.name} · {topic.title}
          </div>
          <div className="en" style={{ fontSize: 11, color: 'var(--sub)' }}>
            {mmss(sec)}
          </div>
        </div>
        <button
          style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: 'var(--sub)', minHeight: 44 }}
          aria-label="자막 켜고 끄기"
          aria-pressed={subtitles}
          onClick={() => setProfile({ subtitles: !subtitles })}
        >
          자막
          <span className={'tg' + (subtitles ? '' : ' off')}>
            <i />
          </span>
        </button>
      </div>

      <div className="stage">
        <div className="halo">
          <Character npc={npc.id} face={face} size={140} speaking={speaking === 'main'} />
        </div>
      </div>

      <div className="log" ref={logRef} aria-live="polite">
        {log.map((b) =>
          b.speaker === 'npc' ? (
            <div key={b.id} className="b bn">
              <span className="en who">
                {npc.name}
                <button className="replay" aria-label="다시 듣기" onClick={() => mic !== 'listening' && say(b.text, 'en-US', npc.id)}>
                  <SpeakerIcon size={14} color="#9AA0B2" />
                </button>
              </span>
              <span>{subtitleText(b.text)}</span>
            </div>
          ) : (
            <div key={b.id} className="b bm">
              {b.text}
              {b.saved && (
                <>
                  <br />
                  <span className="chip">리포트에 저장됨</span>
                </>
              )}
            </div>
          ),
        )}
        {partial && (
          <div className="b bm" style={{ opacity: 0.6 }}>
            {partial}
          </div>
        )}
      </div>

      <div className="micwrap">
        <Waves on={mic === 'listening'} />
        <button
          className={'mic' + (mic === 'listening' ? ' lis' : '')}
          disabled={mic === 'off'}
          aria-label="누르고 있는 동안 말하기"
          onPointerDown={micDown}
          onPointerUp={micUp}
          onPointerCancel={micUp}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && micDown(e)}
          onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && micUp()}
        >
          <MicIcon />
        </button>
        <span className="ml">{label}</span>
      </div>

      {overlay?.kind === 'corr' && (
        <Correction
          npcId={npc.id}
          issue={overlay.issue}
          onRepeat={() => setOverlay({ ...overlay, kind: 'rep' })}
          onSaved={(id) => session.current.expressionIds.push(id)}
        />
      )}
      {overlay?.kind === 'rep' && (
        <Repeat
          npcId={npc.id}
          issue={overlay.issue}
          pron={overlay.pron}
          onPronSaved={(id) => session.current.pronunciationIds.push(id)}
          onBack={backFromOverlay}
        />
      )}

      {confirmEnd && (
        <div className="dialog" onClick={(e) => e.target === e.currentTarget && setConfirmEnd(false)}>
          <div role="alertdialog" aria-label="대화 종료 확인">
            <div style={{ fontWeight: 700 }}>대화를 끝낼까요?</div>
            <div style={{ fontSize: 13, color: 'var(--sub)' }}>마무리 전에 끝내면 친밀도는 오르지 않아요.</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn sec" onClick={() => setConfirmEnd(false)}>
                계속하기
              </button>
              <button className="btn pri" onClick={() => finish(false)}>
                끝내기
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- S05 즉시 첨삭 ---------------- */

function Correction({
  npcId,
  issue,
  onRepeat,
  onSaved,
}: {
  npcId: string;
  issue: Issue;
  onRepeat: () => void;
  onSaved: (id: string) => void;
}) {
  const npc = NPC_BY_ID[npcId];
  const addReview = useStore((s) => s.addReview);
  const { speaking, say, stop, alive } = useSpeech();
  const saved = useRef(false);

  useEffect(() => {
    // 복습 리스트에 자동 저장 (StrictMode 이중 실행 대비 1회만)
    if (!saved.current) {
      saved.current = true;
      const item: ReviewItem = {
        id: uid(),
        kind: 'expression',
        npcId,
        userText: issue.userText,
        correct: issue.fullCorrect,
        highlight: { bad: issue.bad, good: issue.good },
        koExplain: issue.koExplain,
        streak: 0,
        createdAt: new Date().toISOString(),
      };
      addReview(item);
      onSaved(item.id);
    }
    // 한국어 설명 → 올바른 영어 문장 → 따라 말하기로 자동 전환
    const t = setTimeout(async () => {
      await say(issue.koExplain, 'ko-KR', npcId);
      if (!alive.current) return;
      await wait(250);
      await say(issue.fullCorrect, 'en-US', npcId);
      if (!alive.current) return;
      await wait(600);
      if (alive.current) onRepeat();
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="ov" role="dialog" aria-label="즉시 첨삭">
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <span className="pill paused">대화 일시정지</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className="halo" style={{ width: 140, height: 140 }}>
          <Character npc={npcId} face="sad" size={116} speaking={speaking === 'main'} />
        </div>
      </div>
      <span className="label-chip">잠깐! 이렇게 말해야 해</span>
      <div className="card">
        <span className="lb">내가 한 말</span>
        <span style={{ fontSize: 14 }}>
          <Mark text={issue.userText} part={issue.bad} className="bad" />
        </span>
      </div>
      <div className="card" style={{ background: '#1A2A2A' }}>
        <span className="lb">이렇게 말해봐</span>
        <span style={{ fontSize: 15, fontWeight: 700 }}>
          <Mark text={issue.fullCorrect} part={issue.good} className="good" />
        </span>
      </div>
      <div className="card" style={{ background: 'var(--c2)' }}>
        <span className="en who">{npc.name}</span>
        <span style={{ fontSize: 13, lineHeight: 1.6 }}>{issue.koExplain}</span>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', gap: 10 }}>
        <button className="btn sec" style={{ flex: 1 }} onClick={() => say(issue.fullCorrect, 'en-US', npcId)}>
          다시 듣기
        </button>
        <button
          className="btn pri"
          style={{ flex: 1.4 }}
          onClick={() => {
            alive.current = false; // 자동 전환 중단
            stop();
            onRepeat();
          }}
        >
          따라 말하기
        </button>
      </div>
    </div>
  );
}

/* ---------------- S06 따라 말하기 ---------------- */

interface Scores {
  pron: number;
  prosody: number;
  fluency: number;
}

function Repeat({
  npcId,
  issue,
  pron,
  onPronSaved,
  onBack,
}: {
  npcId: string;
  issue: Issue;
  pron?: ScriptedPronunciation;
  onPronSaved: (id: string) => void;
  onBack: () => void;
}) {
  const npc = NPC_BY_ID[npcId];
  const addReview = useStore((s) => s.addReview);
  const { speaking, say, alive } = useSpeech();
  const [tries, setTries] = useState(0);
  const [face, setFace] = useState<Face>('base');
  const [scores, setScores] = useState<Scores | null>(null);
  const [barsIn, setBarsIn] = useState(false);
  const [lowWord, setLowWord] = useState<string | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(true);
  const [label, setLabel] = useState('');
  const pronSaved = useRef(false);
  const words = issue.fullCorrect.split(' ');

  const attempt = async (n: number) => {
    setBusy(true);
    setListening(true);
    setLabel('듣고 있어요… 따라 말해보세요');
    await wait(1500); // M1: 녹음 흉내. M4에서 Azure 발음 평가로 교체
    if (!alive.current) return;
    setListening(false);
    setTries(n);

    const a = pron?.attempts[Math.min(n - 1, pron.attempts.length - 1)] ?? { pron: 90, prosody: 85, fluency: 90, wordScore: 90 };
    setBarsIn(false);
    setScores({ pron: a.pron, prosody: a.prosody, fluency: a.fluency });
    setTimeout(() => alive.current && setBarsIn(true), 50);

    // 70점 미만 단어 → 리포트 "발음 다시 볼 단어" + 복습 리스트
    if (pron && a.wordScore < PASS_SCORE && !pronSaved.current) {
      pronSaved.current = true;
      const item: ReviewItem = {
        id: uid(),
        kind: 'pronunciation',
        npcId,
        userText: pron.word,
        correct: pron.word,
        score: a.wordScore,
        streak: 0,
        createdAt: new Date().toISOString(),
      };
      addReview(item);
      onPronSaved(item.id);
    }

    if (a.pron >= PASS_SCORE) {
      setLowWord(null);
      setTip(null);
      setFace('happy');
      setLabel('통과! 대화로 돌아가요');
      await say(pron?.praise ?? 'Perfect!', 'en-US', npcId);
      await wait(500);
      if (alive.current) onBack();
      return;
    }

    setLowWord(pron?.word ?? null);
    setTip(pron?.tip ?? null);
    setFace('sad');
    if (n >= MAX_TRIES) {
      setLabel('나중에 복습해요');
      await say(npc.failLine ?? '나중에 복습해요', 'ko-KR', npcId);
      await wait(400);
      if (alive.current) onBack();
      return;
    }
    setLabel('한 번 더 해볼까요?');
    if (pron) await say(pron.tip, 'ko-KR', npcId);
    if (!alive.current) return;
    setFace('base');
    setLabel('버튼을 누르고 다시 따라 말해보세요');
    setBusy(false);
  };

  // 진입 시 마이크 자동 ON
  useEffect(() => {
    const t = setTimeout(() => attempt(1), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const norm = (w: string) => w.replace(/\W/g, '').toLowerCase();

  return (
    <div className="ov" role="dialog" aria-label="따라 말하기">
      <div className="top">
        <span style={{ fontWeight: 700 }}>따라 말하기</span>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--sub)' }}>
          시도 <b>{tries}</b> / {MAX_TRIES}
          <span style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: MAX_TRIES }, (_, i) => (
              <i key={i} className={'pp' + (i < tries ? ' on' : '')} />
            ))}
          </span>
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className="halo" style={{ width: 110, height: 110 }}>
          <Character npc={npcId} face={face} size={92} speaking={speaking === 'main'} />
        </div>
      </div>
      <div style={{ background: 'var(--c1)', borderRadius: 18, padding: '18px 12px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 3 }}>
        {words.map((w, i) => (
          <span key={i} className={'w' + (lowWord && norm(w) === lowWord ? ' lo' : '')}>
            {w}
          </span>
        ))}
      </div>
      {scores && (
        <div className="card" style={{ gap: 10 }}>
          {(
            [
              ['발음', scores.pron],
              ['억양', scores.prosody],
              ['유창성', scores.fluency],
            ] as const
          ).map(([k, v]) => (
            <div className="sc" key={k}>
              <span>{k}</span>
              <div className="bar">
                <i style={{ width: barsIn ? `${v}%` : 0 }} />
              </div>
              <b className="en">{v}</b>
            </div>
          ))}
        </div>
      )}
      {tip && (
        <div className="card" style={{ background: 'var(--c2)' }}>
          <span className="en who">{npc.name}</span>
          <span style={{ fontSize: 13 }}>{tip}</span>
        </div>
      )}
      <div className="micwrap" style={{ marginTop: 'auto' }}>
        <Waves on={listening} />
        <button className={'mic' + (listening ? ' lis' : '')} disabled={busy} aria-label="따라 말하기 녹음" onClick={() => attempt(tries + 1)}>
          <MicIcon />
        </button>
        <span className="ml">{label}</span>
      </div>
      <button className="btn sec" onClick={onBack}>
        대화로 돌아가기
      </button>
    </div>
  );
}
