const parts = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor(s / 60) % 60, s: s % 60 };
};
const two = (n: number) => String(n).padStart(2, "0");

/** `3:05`, `1:02:09` */
export function formatClock(ms: number): string {
  const { h, m, s } = parts(ms);
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** 읽어 주기용: `3분 5초` */
export function spokenClock(ms: number): string {
  const { h, m, s } = parts(ms);
  return [h && `${h}시간`, m && `${m}분`, `${s}초`].filter(Boolean).join(" ");
}
