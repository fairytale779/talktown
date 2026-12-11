import { activeReviews, useStore } from '../store';
import { NPC_BY_ID } from '../data/npcs';
import { PLACE_BY_ID, PLACES, talksToNext } from '../data/places';
import Character from '../components/Character';
import { Mark } from '../components/icons';
import { useSpeech } from '../lib/useSpeech';
import type { ReviewItem } from '../data/types';

/** S07 피드백 리포트 */
export default function Report() {
  const report = useStore((s) => s.report)!;
  const reviews = useStore((s) => s.reviews);
  const progress = useStore((s) => s.progress);
  const go = useStore((s) => s.go);
  const placeName = useStore((s) => PLACE_BY_ID[s.place]?.name ?? '카페');
  // 받침 있으면 '으로' (공원으로), 없으면 '로' (카페로)
  const backLabel = `${placeName}${(placeName.charCodeAt(placeName.length - 1) - 0xac00) % 28 ? '으로' : '로'} 돌아가기`;
  const startQuiz = useStore((s) => s.startQuiz);
  const { say } = useSpeech();

  const { session, durationSec, affinityBefore, affinityAfter } = report;
  const npc = NPC_BY_ID[session.npcId];
  const place = PLACES.find((p) => p.id === npc.placeId)?.name ?? '';
  const byIds = (ids: string[]) => ids.map((id) => reviews.find((r) => r.id === id)).filter(Boolean) as ReviewItem[];
  const corr = byIds(session.expressionIds);
  const minor = byIds(session.minorIds);
  const pron = byIds(session.pronunciationIds);
  const quizCount = activeReviews(reviews).length;
  const left = talksToNext(progress[npc.id]?.talks ?? 0);

  const affinityText =
    affinityAfter > affinityBefore
      ? `친밀도 +${affinityAfter - affinityBefore} ♥︎`
      : session.completed
        ? left > 0
          ? `다음 하트까지 ${left}회`
          : '친밀도 최고'
        : '중간에 끝냈어요';

  const item = (r: ReviewItem) => (
    <button key={r.id} className="it" onClick={() => say(r.correct, 'en-US', npc.id)} aria-label={`${r.correct} 듣기`}>
      {r.highlight ? <Mark text={r.userText} part={r.highlight.bad} className="x-bad" /> : <s>{r.userText}</s>}
      <br />→ {r.highlight ? <Mark text={r.correct} part={r.highlight.good} className="x-good" /> : <b>{r.correct}</b>}
    </button>
  );

  return (
    <section className="scr report" aria-label="피드백 리포트">
      <div style={{ background: 'var(--c3)', borderRadius: 18, padding: 14, display: 'flex', flexDirection: 'column', gap: 12, flex: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Character npc={npc.id} face="happy" size={46} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700 }}>오늘의 대화</div>
            <div style={{ fontSize: 12, color: 'var(--sub)' }}>
              {npc.name} · {place} · {(durationSec / 60) | 0}분 {durationSec % 60}초
            </div>
          </div>
          <span style={{ fontSize: 12, color: 'var(--pink)' }}>{affinityText}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6 }}>
          {(
            [
              [corr.length, '즉시 첨삭'],
              [minor.length, '사소한 실수'],
              [pron.length, '발음'],
            ] as const
          ).map(([n, l]) => (
            <div className="st" key={l}>
              <div className="en" style={{ fontSize: 17 }}>
                {n}
              </div>
              <div style={{ fontSize: 11, color: 'var(--sub)' }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="sec2" style={{ flex: 'none' }}>
        <div className="sh">
          즉시 첨삭한 표현<span>{corr.length}</span>
        </div>
        {corr.length ? corr.map(item) : <span className="empty">없음. 좋아요!</span>}
      </div>
      <div className="sec2" style={{ flex: 'none' }}>
        <div className="sh">
          사소한 문법<span>{minor.length}</span>
        </div>
        {minor.length ? minor.map(item) : <span className="empty">없음</span>}
      </div>
      <div className="sec2" style={{ flex: 'none' }}>
        <div className="sh">
          발음 다시 볼 단어<span>{pron.length}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {pron.length ? (
            pron.map((r) => (
              <button key={r.id} className="wc" onClick={() => say(r.correct, 'en-US', npc.id)} aria-label={`${r.correct} 발음 듣기`}>
                <span className="en">
                  {r.userText} · {r.score}
                </span>
              </button>
            ))
          ) : (
            <span className="empty">없음</span>
          )}
        </div>
      </div>

      <button className="btn pri" style={{ marginTop: 'auto' }} disabled={!quizCount} onClick={() => startQuiz('report')}>
        복습 퀴즈 풀기 <span className="badge en">{quizCount}</span>
      </button>
      <button className="link" onClick={() => go('place')}>
        {backLabel}
      </button>
    </section>
  );
}
