import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelSpeech, speak, type Lang } from './audio';

/**
 * 화면별 말하기 훅. speaking에 지금 말하는 캐릭터 슬롯 이름이 들어가서 입 모양 애니메이션에 쓴다.
 * 화면을 벗어나면 alive.current=false 가 되고 재생 중인 음성은 끊긴다.
 */
export function useSpeech() {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancelSpeech();
    };
  }, []);
  const say = useCallback(async (text: string, lang: Lang, npcId: string, slot = 'main') => {
    if (!alive.current) return;
    setSpeaking(slot);
    await speak(text, lang, npcId);
    if (alive.current) setSpeaking((s) => (s === slot ? null : s));
  }, []);
  const stop = useCallback(() => {
    cancelSpeech();
    setSpeaking(null);
  }, []);
  return { speaking, say, stop, alive };
}
