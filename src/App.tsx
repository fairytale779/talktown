import { useEffect } from 'react';
import { useStore } from './store';
import Intro from './screens/Intro';
import Village from './screens/Village';
import Cafe from './screens/Cafe';
import Talk from './screens/Talk';
import Report from './screens/Report';
import Quiz from './screens/Quiz';

export default function App() {
  const loaded = useStore((s) => s.loaded);
  const screen = useStore((s) => s.screen);
  const toast = useStore((s) => s.toast);
  const init = useStore((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <div id="app">
      {loaded && (
        <>
          {screen === 'intro' && <Intro />}
          {screen === 'village' && <Village />}
          {screen === 'cafe' && <Cafe />}
          {screen === 'talk' && <Talk />}
          {screen === 'report' && <Report />}
          {screen === 'quiz' && <Quiz />}
        </>
      )}
      {toast && (
        <div className="toast" key={toast.key} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}
