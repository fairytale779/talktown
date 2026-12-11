import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { NPC_BY_ID, scriptFor } from '../data/npcs';
import type { Face, Issue, Minor, ReviewItem, ScriptedPronunciation, ScriptTurn, Session } from '../data/types';
import { chatTurn, practiceReason } from '../lib/chat';
import Character from '../components/Character';
import { Mark, MicIcon, SpeakerIcon, Waves } from '../components/icons';
import { useSpeech } from '../lib/useSpeech';
import { mmss, uid, wait } from '../lib/util';
import { azureAvailable, startListening, type Listening } from '../lib/azure';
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
  const script: ScriptTurn[] = scriptFor(npc, talk.topicId);

  const { speaking, say, stop, alive } = useSpeech();
  const [face, setFace] = useState<Face>('base');
  const [log, setLog] = useState<LogItem[]>([]);
  const [mic, setMic] = useState<MicState>('off');
  const [label, setLabel] = useState('상대가 말하는 중…');
  const [sec, setSec] = useState(0);
  const [overlay, setOverlay] = useState<null | { kind: 'corr' | 'rep'; issue: Issue; pron?: ScriptedPronunciation }>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const speech = useStore((s) => s.speech);
  const mode = useRef<'pending' | 'ai' | 'script'>('pending');
  const readyLabel =
    speech === 'azure' && mode.current !== 'script' ? '누르고 있는 동안 말하기' : '누르고 있는 동안 말하기 · 연습 모드(정해진 대사)';
  const [partial, setPartial] = useState('');
  const [practiceNote, setPracticeNote] = useState('');
  const readyLabelRef = useRef(readyLabel);
  readyLabelRef.current = readyLabel;
  const listening = useRef<Promise<Listening | undefined>>();
  const affinity = useStore((s) => s.progress[talk.npcId]?.affinity ?? 0);
  const pendingReply = useRef<{ text: string; end: boolean } | null>(null);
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

  /** NPC 한 마디. 마무리 멘트(end)였으면 리포트로 넘어가고 true */
  const npcLine = useCallback(
    async (text: string, f: Face, end: boolean) => {
      setMic('off');
      setLabel('상대가 말하는 중…');
      setFace(f);
      push({ speaker: 'npc', text });
      session.current.turns.push({ speaker: 'npc', text, face: f });
      await say(text, 'en-US', npc.id);
      if (end) {
        setLabel('대화가 끝났어요');
        await wait(1200);
        if (alive.current) finish(true);
        return true;
      }
      return false;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finish, npc.id, say],
  );

  const toMyTurn = useCallback(() => {
    if (!alive.current || finished.current) return;
    setFace('base');
    setMic('ready');
    setLabel(readyLabelRef.current);
  }, [alive]);

  /** [스크립트 모드] 현재 단계가 NPC 차례면 말하게 하고, 내 차례가 되면 마이크를 켠다 */
  const runNpc = useCallback(async () => {
    while (alive.current && !finished.current) {
      const st = script[step.current];
      if (!st) {
        setMic('off');
        setLabel('대화가 끝났어요');
        return;
      }
      if (st.speaker !== 'npc') break;
      step.current += 1;
      if (await npcLine(st.text, st.face, !!st.end)) return;
    }
    toMyTurn();
  }, [alive, npcLine, script, toMyTurn]);

  /**
   * 대화 방식 결정:
   * - AI 모드: Azure 음성 인식 + Claude 대화가 모두 될 때. NPC가 실제로 대답하고 첨삭한다.
   * - 스크립트 모드: 둘 중 하나라도 안 되면 M1처럼 정해진 대사로 진행.
   */
  useEffect(() => {
    const t = setTimeout(async () => {
      setLabel('상대가 다가오는 중…');
      if (await azureAvailable()) {
        const r = await chatTurn({ npcId: npc.id, topicId: talk.topicId, affinity, turns: [] });
        if (!alive.current) return;
        if (r.ok) {
          mode.current = 'ai';
          if (!(await npcLine(r.data.reply, r.data.face, false))) toMyTurn();
          return;
        }
        if (r.reason === 'passcode') return; // 비밀번호 입력 후 다시 말 걸기
      }
      if (!alive.current) return;
      mode.current = 'script';
      void practiceReason().then((t) => alive.current && setPracticeNote(t));
      void runNpc();
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 내 말풍선에 "리포트에 저장됨" 배지 + 복습 리스트 저장 */
  const saveMinors = async (bubbleId: string, minors: Minor[]) => {
    if (!minors.length) return;
    for (const m of minors) {
      const item: ReviewItem = {
        id: uid(),
        kind: 'minor',
        npcId: npc.id,
        userText: m.wrong,
        correct: m.right,
        highlight: { bad: m.bad, good: m.good },
        streak: 0,
        createdAt: new Date().toISOString(),
      };
      addReview(item);
      session.current.minorIds.push(item.id);
    }
    setLog((l) => l.map((b) => (b.id === bubbleId ? { ...b, saved: true } : b)));
    setFace('happy');
    await wait(500);
  };

  /** 내 발화 처리. heard = 실제 음성 인식 결과(Azure). 스크립트 모드에서 없으면 정해진 내 대사를 쓴다. */
  const handleUtterance = async (heard?: string) => {
    if (mode.current === 'ai' && heard) return aiUtterance(heard);

    const st = script[step.current];
    if (!st || st.speaker !== 'me') return;
    step.current += 1;
    setMic('off');
    setLabel('');
    const said = heard || st.text;
    const bubbleId = push({ speaker: 'me', text: said });
    session.current.turns.push({ speaker: 'me', text: said });
    if (st.minor) await saveMinors(bubbleId, [st.minor]);
    if (st.issue) {
      setFace('sad');
      await wait(700);
      if (alive.current) setOverlay({ kind: 'corr', issue: st.issue, pron: st.pron });
      return;
    }
    if (alive.current) void runNpc();
  };

  /** [AI 모드] Claude가 대답 + 즉시 첨삭(issue) / 사소한 실수(minor) 판정 (SPEC 5-1) */
  const aiUtterance = async (said: string) => {
    setMic('off');
    setLabel('생각하는 중…');
    const before = session.current.turns.map(({ speaker, text }) => ({ speaker, text }));
    const bubbleId = push({ speaker: 'me', text: said });
    session.current.turns.push({ speaker: 'me', text: said });

    const r = await chatTurn({ npcId: npc.id, topicId: talk.topicId, affinity, turns: before, userText: said });
    if (!alive.current) return;
    if (!r.ok) {
      // 실패한 말은 없던 걸로 하고 다시 말할 수 있게
      setLog((l) => l.filter((b) => b.id !== bubbleId));
      session.current.turns.pop();
      if (r.reason !== 'passcode') showToast(r.reason === 'busy' ? '요청이 많아요. 잠시 후 다시 말해주세요' : '연결이 불안정해요. 다시 말해주세요');
      return toMyTurn();
    }
    const d = r.data;
    await saveMinors(bubbleId, d.minor);
    if (!alive.current) return;
    if (d.issue) {
      pendingReply.current = { text: d.reply, end: d.end };
      setFace('sad');
      await wait(700);
      if (!alive.current) return;
      setOverlay({
        kind: 'corr',
        issue: {
          type: 'expression',
          bad: d.issue.bad,
          good: d.issue.good,
          userText: d.issue.user_text,
          fullCorrect: d.issue.full_correct,
          koExplain: d.issue.ko_explain,
        },
      });
      return;
    }
    if (!(await npcLine(d.reply, d.face, d.end))) toMyTurn();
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
    setTimeout(async () => {
      if (!alive.current) return;
      const p = pendingReply.current;
      pendingReply.current = null;
      if (mode.current === 'ai' && p) {
        // 첨삭 후 이어서 할 대사 (issue가 있을 때의 reply)
        if (!(await npcLine(p.text, 'happy', p.end))) toMyTurn();
      } else void runNpc();
    }, 400);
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

      {practiceNote && (
        <div className="practice-note" role="status">
          {practiceNote}
        </div>
      )}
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
  prosody: number | null; // null: 아직 측정 안 함 (M4)
  fluency: number | null;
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
  const [lowWords, setLowWords] = useState<string[]>([]);
  const [tip, setTip] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(true);
  const [label, setLabel] = useState('');
  const pronSaved = useRef(false);
  const words = issue.fullCorrect.split(' ');
  const norm = (w: string) => w.replace(/[^\w']/g, '').toLowerCase();
  const targets = words.map(norm).filter(Boolean);

  /**
   * 한 번 녹음해서 인식 문장을 돌려줌. 말이 끝나면(잠깐 조용하면) 자동으로 멈춤.
   * Azure를 못 쓰면 undefined → 스크립트 점수 사용
   */
  const recordOnce = async (): Promise<string | undefined> => {
    let text = '';
    let last = Date.now();
    const l = await startListening((t) => {
      text = t;
      last = Date.now();
    });
    if (!l) {
      await wait(1500); // 연습 모드: 녹음 흉내
      return undefined;
    }
    const t0 = Date.now();
    while (alive.current) {
      await wait(200);
      const now = Date.now();
      const said = text.split(/\s+/).filter(Boolean).length;
      if (now - t0 > 9000) break; // 최대 9초
      if (!text && now - t0 > 5000) break; // 5초간 아무 말 없음
      if (text && now - last > 1300) break; // 말이 끝남
      if (said >= targets.length && now - last > 600) break;
    }
    return l.stop();
  };

  const attempt = async (n: number) => {
    setBusy(true);
    setListening(true);
    setLabel('듣고 있어요… 따라 말해보세요');
    const heard = await recordOnce();
    if (!alive.current) return;
    setListening(false);
    setTries(n);

    let a: { pron: number; prosody: number | null; fluency: number | null; wordScore: number };
    let missed: string[] = [];
    if (heard !== undefined) {
      // M3 임시 채점: 목표 문장 단어가 인식 결과에 얼마나 들어 있는지. 억양·유창성은 M4(Azure 발음 평가)에서 측정
      const pool = heard.split(/\s+/).map(norm).filter(Boolean);
      missed = targets.filter((w) => {
        const i = pool.indexOf(w);
        if (i < 0) return true;
        pool.splice(i, 1);
        return false;
      });
      const score = Math.round(((targets.length - missed.length) / Math.max(1, targets.length)) * 100);
      a = { pron: score, prosody: null, fluency: null, wordScore: score };
    } else {
      a = pron?.attempts[Math.min(n - 1, pron.attempts.length - 1)] ?? { pron: 90, prosody: 85, fluency: 90, wordScore: 90 };
    }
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
      setLowWords([]);
      setTip(null);
      setFace('happy');
      setLabel('통과! 대화로 돌아가요');
      await say(pron?.praise ?? 'Nice! You got it!', 'en-US', npcId);
      await wait(500);
      if (alive.current) onBack();
      return;
    }

    const tipText =
      heard !== undefined
        ? heard
          ? `'${missed.slice(0, 2).join("', '")}' 부분이 잘 안 들렸어요. 천천히 또박또박 다시 해봐요!`
          : '목소리가 잘 안 들렸어요. 조금 더 크게 다시 해봐요!'
        : (pron?.tip ?? null);
    setLowWords(heard !== undefined ? missed : pron ? [pron.word] : []);
    setTip(tipText);
    setFace('sad');
    if (n >= MAX_TRIES) {
      setLabel('나중에 복습해요');
      await say(npc.failLine ?? '나중에 복습해요', 'ko-KR', npcId);
      await wait(400);
      if (alive.current) onBack();
      return;
    }
    setLabel('한 번 더 해볼까요?');
    if (tipText) await say(tipText, 'ko-KR', npcId);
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
          <span key={i} className={'w' + (lowWords.includes(norm(w)) ? ' lo' : '')}>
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
                <i style={{ width: barsIn && v !== null ? `${v}%` : 0 }} />
              </div>
              <b className="en">{v ?? '—'}</b>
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
