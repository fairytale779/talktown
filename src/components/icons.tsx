// 이모지 대신 쓰는 SVG 아이콘 (SPEC 9장: 이모지 아이콘 금지)

export const MicIcon = () => (
  <svg width="26" height="32" viewBox="0 0 30 36" aria-hidden="true">
    <rect x="9" y="2" width="12" height="20" rx="6" fill="#0E1020" />
    <path d="M4 16c0 6 5 11 11 11s11-5 11-11" stroke="#0E1020" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M15 27v6" stroke="#0E1020" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M3 1.5v11l9.5-5.5z" fill="currentColor" />
  </svg>
);

export const SpeakerIcon = ({ muted = false, color = 'currentColor', size = 18 }: { muted?: boolean; color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2 6h3l4-3v10l-4-3H2z" fill={color} />
    {muted ? (
      <path d="M11 6l4 4M15 6l-4 4" stroke={color} strokeWidth="1.5" />
    ) : (
      <path d="M11 5c1.5 1.5 1.5 4.5 0 6" stroke={color} strokeWidth="1.5" fill="none" />
    )}
  </svg>
);

export const LockIcon = () => (
  <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
    <rect x="2" y="8" width="12" height="9" rx="2.5" fill="#9AA0B2" />
    <path d="M5 8V5.5a3 3 0 0 1 6 0V8" stroke="#9AA0B2" strokeWidth="2" fill="none" />
  </svg>
);

export const BellIcon = () => (
  <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true">
    <path d="M13 3c-5 0-8 4-8 9v6l-3 4h22l-3-4v-6c0-5-3-9-8-9z" fill="#F2C27B" />
    <circle cx="13" cy="25" r="3" fill="#F2C27B" />
  </svg>
);

/** 하트 n/5. 텍스트 하트에 FE0E(텍스트 표시)를 붙여 이모지로 바뀌지 않게 함 */
export const Hearts = ({ n }: { n: number }) => (
  <span className="hz" aria-label={`친밀도 ${n} / 5`}>
    {'♥︎'.repeat(n)}
    <s>{'♥︎'.repeat(5 - n)}</s>
  </span>
);

export const Stars = ({ n }: { n: number }) => (
  <span style={{ color: 'var(--ac)' }} aria-label={`난이도 ${n} / 3`}>
    {'★'.repeat(n)}
    <span style={{ color: '#3A3E4C' }}>{'★'.repeat(3 - n)}</span>
  </span>
);

export const Waves = ({ on }: { on: boolean }) => (
  <div className={'wv' + (on ? ' on' : '')} aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
    <i />
  </div>
);

/** 문장 안의 part를 className으로 감싸서 표시 */
export function Mark({ text, part, className }: { text: string; part: string; className: string }) {
  const i = part ? text.indexOf(part) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className={className}>{part}</span>
      {text.slice(i + part.length)}
    </>
  );
}
