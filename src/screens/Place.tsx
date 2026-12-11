import { useEffect, useState } from 'react';
import { activeReviews, shownStreak, shownTodayTalks, useStore } from '../store';
import { NPC_BY_ID, npcsAt } from '../data/npcs';
import Character, { CharacterView } from '../components/Character';
import { CloseIcon, Hearts, SpeakerIcon, Stars } from '../components/icons';
import { useSpeech } from '../lib/useSpeech';
import { PLACE_BY_ID, talksToNext } from '../data/places';
import { placeBg } from '../lib/art';
import { unlockAudio } from '../lib/audio';
import { ensureMicPermission } from '../lib/azure';
import { wait } from '../lib/util';

/** S02 장소(카페·공원…) + S03 NPC 정보 팝업 */
export default function Place() {
  const placeId = useStore((s) => s.place);
  const place = PLACE_BY_ID[placeId] ?? PLACE_BY_ID.cafe;
  const progress = useStore((s) => s.progress);
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const reviews = useStore((s) => s.reviews);
  const startQuiz = useStore((s) => s.startQuiz);
  const showToast = useStore((s) => s.showToast);
  const reviewCount = activeReviews(reviews).length;
  const [picker, setPicker] = useState(!profile.gender);
  const [sheet, setSheet] = useState<string | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const { speaking, say, alive } = useSpeech();
  const [showGuide] = useState(!profile.cafeGuideSeen);

  const npcs = npcsAt(place.id);
  const host = npcs.find((n) => n.greet);
  const bg = placeBg(place.id);

  // 인트로 직후 인사 (재방문이면 다른 인사)
  useEffect(() => {
    const st = useStore.getState();
    if (!st.greet || !host?.greet) return;
    useStore.setState({ greet: false });
    const line = st.profile.visited ? host.greet.back : host.greet.first;
    (async () => {
      await wait(400);
      if (!alive.current) return;
      setBubble(line);
      await say(line, 'en-US', host.id, host.id);
      await wait(800);
      if (alive.current) setBubble(null);
    })();
    if (!st.profile.visited) st.setProfile({ visited: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = (id: string) => {
    unlockAudio();
    if (!profile.cafeGuideSeen) setProfile({ cafeGuideSeen: true });
    setSheet(id);
  };

  return (
    <section className="scr" aria-label={place.name}>
      {/* 마을 화면은 나중에 구현 → 카페가 첫 화면. 연속 학습·오늘 목표를 여기서 보여줌 */}
      <div className="top">
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 18 }}>
            <span className="en">Talk Town</span> · {place.name}
          </div>
          <div className="stat" style={{ marginTop: 4 }}>
            <span className="pill sm">
              <span className="en">Day {shownStreak(profile)}</span>
            </span>
            <span className="pill sm">
              오늘 <span className="en">{shownTodayTalks(profile)} / {profile.dailyGoal}</span>
            </span>
          </div>
        </div>
        <button className="ic" aria-label={profile.muted ? '소리 켜기' : '소리 끄기'} onClick={() => setProfile({ muted: !profile.muted })}>
          <SpeakerIcon muted={profile.muted} color={profile.muted ? '#9AA0B2' : '#F2F4F8'} />
        </button>
      </div>

      <div
        className={'scene' + (bg ? ' has-bg' : ' fb-' + place.id)}
        style={{ background: bg ? `center bottom / cover no-repeat url(${bg})` : `linear-gradient(${place.tint[0]}, ${place.tint[1]})` }}
      >
        {!bg && <FallbackDecor placeId={place.id} />}
        {npcs.map((n) => {
          const p = progress[n.id];
          const sp = n.spot ?? { x: 50, y: 30 };
          return (
            <button
              key={n.id}
              className="npc"
              style={{ left: `${sp.x}%`, bottom: `${sp.y}%` }}
              onClick={() => open(n.id)}
              aria-label={`${n.name}에게 말 걸기`}
            >
              {bubble && n.id === host?.id && <span className="say on en">{bubble}</span>}
              {!p?.met && <span className="new">NEW</span>}
              <span className="tag">
                {n.name} <Hearts n={p?.affinity ?? 0} />
              </span>
              <span className="blink">
                <Character npc={n.id} size={sp.size ?? 66} bob={!n.look.flat} speaking={speaking === n.id} />
              </span>
              {sp.y < 50 && <span className="shadow" />}
            </button>
          );
        })}
        <button
          className="me-spot"
          style={{ left: `${place.meSpot.x}%`, bottom: `${place.meSpot.y}%` }}
          aria-label="내 캐릭터 바꾸기"
          onClick={() => setPicker(true)}
        >
          <Character npc="me" size={54} />
          <span className="shadow" />
        </button>
      </div>
      {showGuide ? (
        <div className="guide">대화하고 싶은 캐릭터를 눌러보세요</div>
      ) : (
        <button className="mochi-card" onClick={() => (reviewCount ? startQuiz('place') : showToast('복습할 항목이 아직 없어요'))}>
          <span className="halo" style={{ width: 52, height: 52 }}>
            <Character npc="mochi" size={46} bob />
          </span>
          <span className="mochi-bub">{reviewCount ? `복습할 표현이 ${reviewCount}개 있어~ 눌러서 복습하자!` : '대화하고 오면 같이 복습하자~'}</span>
        </button>
      )}
      {picker && (
        <GenderPicker
          current={profile.gender}
          onPick={(gender) => {
            setProfile({ gender });
            setPicker(false);
          }}
          onClose={profile.gender ? () => setPicker(false) : undefined}
        />
      )}

      {sheet && <NpcSheet id={sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}

/** '나' 캐릭터 고르기 (처음 한 번 + 카페에서 내 캐릭터를 누르면 다시) */
function GenderPicker({ current, onPick, onClose }: { current?: 'male' | 'female'; onPick: (g: 'male' | 'female') => void; onClose?: () => void }) {
  return (
    <div className="dialog" onClick={(e) => onClose && e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="내 캐릭터 고르기">
        <div style={{ fontWeight: 700 }}>나는 어떤 모습일까요?</div>
        <div style={{ fontSize: 13, color: 'var(--sub)' }}>카페에서 내 캐릭터를 누르면 언제든 바꿀 수 있어요.</div>
        <div style={{ display: 'flex', gap: 10 }}>
          {(
            [
              ['female', '여자'],
              ['male', '남자'],
            ] as const
          ).map(([g, label]) => (
            <button key={g} className={'opt pick' + (current === g ? ' sel' : '')} onClick={() => onPick(g)}>
              <CharacterView npc={`me_${g}`} size={72} />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 배경 그림이 없을 때 쓰는 간단한 장식 (그림 파일을 넣으면 안 보임) */
function FallbackDecor({ placeId }: { placeId: string }) {
  if (placeId === 'cafe')
    return (
      <>
        <span className="fb-window" />
        <span className="fb-menu en">MENU</span>
        <span className="fb-counter" />
        <span className="fb-floor" />
      </>
    );
  return null;
}

function NpcSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const npc = NPC_BY_ID[id];
  const p = useStore((s) => s.progress[id]);
  const startTalk = useStore((s) => s.startTalk);
  const affinity = p?.affinity ?? 0;
  const talks = p?.talks ?? 0;
  const firstOpen = npc.topics.find((t) => t.minAffinity <= affinity);
  const [topic, setTopic] = useState(firstOpen?.id ?? '');
  const left = talksToNext(talks);
  const speech = useStore((s) => s.speech);
  const showToast = useStore((s) => s.showToast);
  const [asking, setAsking] = useState(false);

  // 실제 음성 인식을 쓸 때만 마이크 권한 요청 (Azure 미연결이면 스크립트 대화로 바로 시작)
  const go = async () => {
    if (speech === 'azure') {
      setAsking(true);
      const ok = await ensureMicPermission();
      setAsking(false);
      if (!ok) return showToast('마이크 권한을 허용해야 대화할 수 있어요');
    }
    startTalk(id, topic);
  };

  return (
    <div className="sheetbg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label={`${npc.name} 정보`}>
        <span style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, background: '#3A3E4C' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 80, height: 80, borderRadius: 24, background: 'var(--c3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Character npc={id} size={70} />
            </div>
            <div>
              <div className="en" style={{ fontSize: 22 }}>
                {npc.name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--sub)' }}>{npc.role}</div>
            </div>
          </div>
          <button className="ic" aria-label="닫기" style={{ background: 'var(--c2)' }} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div className="kv">
          {npc.info.map(([k, v]) => (
            <span key={k} style={{ display: 'contents' }}>
              <b>{k}</b>
              <span>{v}</span>
            </span>
          ))}
          <b>난이도</b>
          <Stars n={npc.stars} />
          <b>친밀도</b>
          <span>
            <Hearts n={affinity} />
            <span style={{ fontSize: 11, color: 'var(--sub)', marginLeft: 8 }}>
              {left > 0 ? `다음 하트까지 대화 ${left}회` : '최고 단계'}
            </span>
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>대화 주제</span>
          {npc.topics.map((t) => {
            const locked = t.minAffinity > affinity;
            return (
              <button key={t.id} className={'opt' + (t.id === topic ? ' sel' : '')} disabled={locked} onClick={() => setTopic(t.id)}>
                <span className="rd" />
                {t.title}
                {locked && ` · 친밀도 ${t.minAffinity} 필요`}
              </button>
            );
          })}
        </div>
        <button className="btn pri" disabled={!topic || asking} onClick={go}>
          {asking ? '마이크 권한 확인 중…' : '말 걸기'}
        </button>
      </div>
    </div>
  );
}
