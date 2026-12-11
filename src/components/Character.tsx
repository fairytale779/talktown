import type { CharacterLook, Face } from '../data/types';
import { NPC_BY_ID } from '../data/npcs';
import { useStore } from '../store';

/**
 * 앱 전체 캐릭터는 이 컴포넌트 하나로 그린다 (SPEC 7장).
 * src/assets/characters/{npc}_{face}.png 가 있으면 이미지를, 없으면 임시 SVG를 쓴다.
 * 이미지는 파일을 넣기만 하면 자동 반영 (빌드 시 import.meta.glob으로 수집).
 */
const IMAGES = import.meta.glob('../assets/characters/*.png', { eager: true, as: 'url' }) as Record<string, string>;
const imageFor = (npc: string, face: Face): string | undefined => {
  const pick = (f: Face) => IMAGES[`../assets/characters/${npc}_${f}.png`];
  // 표정이 없으면 base, base도 없으면 표정 없는 이름({npc}.png)
  return pick(face) ?? pick('base') ?? IMAGES[`../assets/characters/${npc}.png`];
};

interface Props {
  npc: string; // npc id 또는 'me' (나: 설정한 성별에 따라 me_male / me_female)
  face?: Face;
  size: number;
  speaking?: boolean;
  bob?: boolean; // 대기 모션
}

export default function Character({ npc, face = 'base', size, speaking = false, bob = false }: Props) {
  const gender = useStore((s) => s.profile.gender) ?? 'male';
  return <CharacterView npc={npc === 'me' ? `me_${gender}` : npc} face={face} size={size} speaking={speaking} bob={bob} />;
}

/** 성별을 직접 지정해서 그릴 때 (성별 선택 창) */
export function CharacterView({ npc, face = 'base', size, speaking = false, bob = false }: Props) {
  const cls = ['char', speaking && 'speaking', bob && 'bob'].filter(Boolean).join(' ');
  const img = imageFor(npc, face) ?? (npc.startsWith('me_') ? imageFor('me', face) : undefined);
  if (img) {
    return (
      <span className={cls + ' char-img'} style={{ width: size, height: size }}>
        <img src={img} width={size} height={size} alt="" draggable={false} />
      </span>
    );
  }
  const look: CharacterLook = ME_LOOK[npc] ?? NPC_BY_ID[npc]?.look ?? {};
  return (
    <span className={cls} style={{ width: size, height: size }}>
      {look.kind === 'otter' ? <Otter face={face} size={size} /> : <Human look={look} face={face} size={size} />}
    </span>
  );
}

const ME_LOOK: Record<string, CharacterLook> = {
  me_male: { hair: '#2A2D36', shirt: '#8EA2FF' },
  me_female: { hair: '#3B2A26', shirt: '#C3B1FF', long: true },
};

const INK = '#14161C';
const line = { stroke: INK, fill: 'none', strokeLinecap: 'round' as const };

function Human({ look, face, size }: { look: CharacterLook; face: Face; size: number }) {
  const hair = look.hair ?? '#2A2D36';
  let eyes, mouth, brows;
  if (face === 'happy') {
    eyes = <path d="M27 42q4-5 8 0M45 42q4-5 8 0" {...line} strokeWidth={2.4} />;
    mouth = (
      <>
        <g className="m1"><path d="M34 48q6 8 12 0z" fill={INK} /></g>
        <ellipse className="m2" cx="40" cy="50" rx="5" ry="4" fill={INK} />
      </>
    );
  } else if (face === 'sad') {
    eyes = (
      <>
        <circle cx="31" cy="43" r="3" fill={INK} />
        <circle cx="49" cy="43" r="3" fill={INK} />
      </>
    );
    brows = <path d="M26 36l8-3M54 36l-8-3" {...line} strokeWidth={2} />;
    mouth = (
      <>
        <g className="m1"><path d="M35 53q5-5 10 0" {...line} strokeWidth={2} /></g>
        <ellipse className="m2" cx="40" cy="52" rx="3" ry="2.5" fill={INK} />
        <ellipse cx="53" cy="49" rx="2" ry="3" fill="#8EA2FF" />
      </>
    );
  } else {
    const r = look.kid ? 3.5 : 3;
    const cy = look.kid ? 42 : 41;
    eyes = (
      <>
        <circle cx="31" cy={cy} r={r} fill={INK} />
        <circle cx="49" cy={cy} r={r} fill={INK} />
      </>
    );
    if (look.brow) brows = <path d="M27 35l8 2M53 35l-8 2" {...line} strokeWidth={2} />;
    mouth = (
      <>
        <g className="m1">
          {look.flat ? <path d="M36 50h8" {...line} strokeWidth={2} /> : <path d="M36 49q4 4 8 0" {...line} strokeWidth={2} />}
        </g>
        <ellipse className="m2" cx="40" cy="50" rx="3.5" ry="3" fill={INK} />
      </>
    );
  }
  const blush = !(look.flat && face !== 'happy');
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      {look.long && <path d="M14 40a26 26 0 0 1 52 0v22q-5 5-11 1H25q-6 4-11-1z" fill={hair} />}
      {look.pony && <circle cx="63" cy="28" r="8" fill={hair} />}
      {look.pigtails && (
        <>
          <circle cx="14" cy="36" r="8" fill={hair} />
          <circle cx="66" cy="36" r="8" fill={hair} />
        </>
      )}
      <ellipse cx="40" cy="70" rx="20" ry="12" fill={look.shirt ?? '#8EA2FF'} />
      <circle cx="40" cy="38" r="24" fill="#FFE2CF" />
      <path d="M16 38a24 24 0 0 1 48 0c-7-8-15-11-24-11s-17 3-24 11z" fill={hair} />
      {brows}
      {eyes}
      {blush && (
        <>
          <ellipse cx="25" cy="48" rx="4" ry="2.5" fill="#FFB3C1" />
          <ellipse cx="55" cy="48" rx="4" ry="2.5" fill="#FFB3C1" />
        </>
      )}
      {mouth}
    </svg>
  );
}

function Otter({ face, size }: { face: Face; size: number }) {
  const eyes =
    face === 'happy' ? (
      <path d="M28 39q4-5 8 0M44 39q4-5 8 0" {...line} strokeWidth={2.4} />
    ) : face === 'sad' ? (
      <>
        <circle cx="32" cy="39" r="3" fill={INK} />
        <circle cx="48" cy="39" r="3" fill={INK} />
        <path d="M27 33l7-2M53 33l-7-2" {...line} strokeWidth={2} />
      </>
    ) : (
      <>
        <circle cx="32" cy="38" r="3" fill={INK} />
        <circle cx="48" cy="38" r="3" fill={INK} />
      </>
    );
  const mouth =
    face === 'sad' ? (
      <>
        <g className="m1"><path d="M36 51q4-3 8 0" {...line} strokeWidth={2} /></g>
        <ellipse className="m2" cx="40" cy="51" rx="3" ry="2.5" fill={INK} />
      </>
    ) : (
      <>
        <g className="m1"><path d="M36 49q4 3 8 0" {...line} strokeWidth={2} /></g>
        <ellipse className="m2" cx="40" cy="50" rx="3" ry="2.5" fill={INK} />
      </>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="20" cy="22" r="7" fill="#A47A5C" />
      <circle cx="60" cy="22" r="7" fill="#A47A5C" />
      <ellipse cx="40" cy="66" rx="24" ry="14" fill="#A47A5C" />
      <ellipse cx="40" cy="66" rx="14" ry="10" fill="#F1E2CF" />
      <circle cx="40" cy="38" r="25" fill="#A47A5C" />
      <ellipse cx="40" cy="45" rx="17" ry="13" fill="#F1E2CF" />
      {eyes}
      <ellipse cx="40" cy="44" rx="4" ry="3" fill={INK} />
      {mouth}
      <ellipse cx="26" cy="47" rx="4" ry="2.5" fill="#FFB3C1" />
      <ellipse cx="54" cy="47" rx="4" ry="2.5" fill="#FFB3C1" />
      <circle cx="40" cy="63" r="6" fill="#B9C3FF" />
    </svg>
  );
}
