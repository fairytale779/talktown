import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { audioUnlocked, chime, unlockAudio } from '../lib/audio';
import { isNight } from '../lib/util';
import { BellIcon } from '../components/icons';

/** S00 카페 입장 인트로 */
export default function Intro() {
  const [phase, setPhase] = useState<'idle' | 'open' | 'zoom'>('idle');
  const started = useRef(false);
  const timers = useRef<number[]>([]);
  const night = useRef(isNight()).current;

  const enter = () => {
    timers.current.forEach(clearTimeout);
    useStore.setState({ greet: true, screen: 'place', place: 'cafe' });
  };

  const start = () => {
    if (started.current) return;
    started.current = true;
    setPhase('open');
    chime();
    timers.current.push(
      window.setTimeout(() => setPhase('zoom'), 1000),
      window.setTimeout(enter, 2000),
    );
  };

  useEffect(() => {
    // 오디오가 이미 풀려 있으면 0.5초 뒤 자동 시작. 아니면(대부분의 폰) 첫 탭을 기다렸다가 종소리와 함께 시작.
    if (audioUnlocked()) timers.current.push(window.setTimeout(start, 500));
    const t = timers.current;
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onTap = () => {
    unlockAudio();
    if (!started.current) start();
    else enter(); // 연출 중 탭 → 건너뛰기
  };

  return (
    <section
      className={['scr intro', night ? '' : 'day', phase !== 'idle' && 'open ring', phase === 'zoom' && 'zoom'].filter(Boolean).join(' ')}
      aria-label="카페 입장"
      onClick={onTap}
    >
      {night ? (
        <>
          <span className="sky-dot" style={{ top: '9%', left: '18%', width: 3, height: 3, background: '#B9C3FF' }} />
          <span className="sky-dot" style={{ top: '14%', left: '72%', width: 2, height: 2, background: '#B9C3FF' }} />
          <span className="sky-dot" style={{ top: '7%', right: '14%', width: 26, height: 26, background: '#E8ECFF', opacity: 0.85 }} />
        </>
      ) : (
        <span className="sky-dot" style={{ top: '7%', right: '14%', width: 34, height: 34, background: '#F2C27B' }} />
      )}
      <div className="shop">
        <span className="sign en">Cafe</span>
        <div className="awn">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="wall">
          <span className="win" />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="bell">
              <BellIcon />
              <span className="ding">띠링~</span>
            </div>
            <div className="door">
              <i />
              <i />
            </div>
          </div>
          <span className="win" />
        </div>
        <div className="ground" />
      </div>
      {phase === 'idle' && <span className="hint">문을 눌러 들어가기</span>}
    </section>
  );
}
