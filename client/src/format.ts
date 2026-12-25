export function formatTime(ms: number): string {
  // Round first, so 59.999 s reads as 1:00.00 and never as 0:60.00.
  const hundredths = Math.round(ms / 10);
  const minutes = Math.floor(hundredths / 6000);
  const seconds = ((hundredths % 6000) / 100).toFixed(2).padStart(5, '0');
  return `${minutes}:${seconds}`;
}
