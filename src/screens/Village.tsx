import { activeReviews, shownStreak, shownTodayTalks, useStore } from '../store';
import { PLACES } from '../data/places';
import { npcsAt } from '../data/npcs';
import Character from '../components/Character';
import { LockIcon } from '../components/icons';
import { placeCard, villageArt } from '../lib/art';

/** S01 마을 맵 */
export default function Village() {
  const profile = useStore((s) => s.profile);
  const reviews = useStore((s) => s.reviews);
  const enterPlace = useStore((s) => s.enterPlace);
  const showToast = useStore((s) => s.showToast);
  const startQuiz = useStore((s) => s.startQuiz);
  const n = activeReviews(reviews).length;
  const art = villageArt();

  const openPlace = (id: string) => {
    const pl = PLACES.find((p) => p.id === id)!;
    if (!pl.open) return showToast(pl.unlockHint ?? '아직 잠겨 있어요');
    if (!pl.ready) return showToast('아직 준비 중이에요');
    enterPlace(id);
  };

  return (
    <section className="scr" aria-label="마을 맵" style={{ gap: 14, overflowY: 'auto' }}>
      <div className="top">
        <div style={{ fontWeight: 700, fontSize: 18 }} className="en">
          Talk Town
        </div>
        <div className="stat">
          <span className="pill">
            <span className="en">Day {shownStreak(profile)}</span>
          </span>
          <span className="pill">
            오늘 <span className="en">{shownTodayTalks(profile)} / {profile.dailyGoal}</span>
          </span>
        </div>
      </div>

      {art && <img className="village-art" src={art} alt="Talk Town 마을 풍경" />}

      <button className="mochi-card" onClick={() => (n ? startQuiz('village') : showToast('복습할 항목이 아직 없어요'))}>
        <span className="halo" style={{ width: 64, height: 64 }}>
          <Character npc="mochi" size={56} bob />
        </span>
        <span className="mochi-bub">{n ? `복습할 표현이 ${n}개 있어~` : '대화하고 오면 같이 복습하자~'}</span>
      </button>

      <div className="places">
        {PLACES.map((pl) => {
          const count = npcsAt(pl.id).length;
          const card = placeCard(pl.id);
          return (
            <button
              key={pl.id}
              className={'place' + (pl.open ? '' : ' locked')}
              onClick={() => openPlace(pl.id)}
              style={{ background: card ? `linear-gradient(#0000 30%, #000c), center / cover url(${card})` : `linear-gradient(160deg, ${pl.tint[0]}, var(--c1))` }}
            >
              {!pl.open && (
                <span className="lock">
                  <LockIcon />
                </span>
              )}
              <span className="pn">{pl.name}</span>
              <span className="pd">{pl.desc}</span>
              <span className="pc">{pl.ready ? `만날 수 있는 사람 ${count}명` : pl.open ? '준비 중' : '잠김'}</span>
            </button>
          );
        })}
      </div>

      <button className="btn pri" style={{ marginTop: 'auto' }} disabled={!n} onClick={() => startQuiz('village')}>
        복습하기 <span className="badge en">{n}</span>
      </button>
    </section>
  );
}
