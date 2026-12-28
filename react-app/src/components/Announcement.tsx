import { useState } from 'react';

interface Props {
  text: string;
  tone?: 'info' | 'warning';
}

export function Announcement({ text, tone = 'info' }: Props) {
  const key = `spse-shell:dismissed:${text}`;
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(key) === '1');
  if (dismissed) return null;

  const dismiss = (): void => {
    sessionStorage.setItem(key, '1');
    setDismissed(true);
  };
  return (
    <div className={`spse-announcement spse-announcement-${tone}`} role="status">
      <span>{text}</span>
      <button type="button" onClick={dismiss} aria-label="Dismiss announcement">✕</button>
    </div>
  );
}
