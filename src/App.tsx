import { useEffect, useState } from 'react';
import { useStore } from './store';
import Intro from './screens/Intro';
import Village from './screens/Village';
import Place from './screens/Place';
import Talk from './screens/Talk';
import Report from './screens/Report';
import Quiz from './screens/Quiz';
import { onSpeechStatus, setPasscode, warmUp } from './lib/azure';

export default function App() {
  const loaded = useStore((s) => s.loaded);
  const screen = useStore((s) => s.screen);
  const toast = useStore((s) => s.toast);
  const speech = useStore((s) => s.speech);
  const init = useStore((s) => s.init);

  useEffect(() => {
    onSpeechStatus((speech) => useStore.setState({ speech }));
    void init();
    warmUp();
  }, [init]);

  return (
    <div id="app">
      {loaded && (
        <>
          {screen === 'intro' && <Intro />}
          {/* 마을(S01)은 나중에 구현: 지금은 들어가는 버튼이 없음 */}
          {screen === 'village' && <Village />}
          {screen === 'place' && <Place />}
          {screen === 'talk' && <Talk />}
          {screen === 'report' && <Report />}
          {screen === 'quiz' && <Quiz />}
        </>
      )}
      {speech === 'passcode' && screen !== 'intro' && <PasscodeDialog />}
      {toast && (
        <div className="toast" key={toast.key} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}

/** 배포 주소를 아는 사람이 내 API 키를 쓰지 못하게 하는 접속 비밀번호 (한 번 입력하면 기기에 저장) */
function PasscodeDialog() {
  const [v, setV] = useState('');
  const submit = () => {
    if (!v) return;
    setPasscode(v);
    warmUp();
  };
  return (
    <div className="dialog">
      <div role="dialog" aria-label="접속 비밀번호">
        <div style={{ fontWeight: 700 }}>접속 비밀번호</div>
        <div style={{ fontSize: 13, color: 'var(--sub)' }}>음성 기능을 쓰려면 처음 한 번만 입력해 주세요.</div>
        <input
          type="password"
          value={v}
          autoFocus
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          style={{ height: 48, borderRadius: 14, border: '2px solid var(--c2)', background: 'var(--c2)', color: 'var(--ink)', padding: '0 14px', font: 'inherit' }}
        />
        <button className="btn pri" disabled={!v} onClick={submit}>
          확인
        </button>
      </div>
    </div>
  );
}
