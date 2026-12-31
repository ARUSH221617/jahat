export function schedule(previous: number, remembered: boolean, now: Date) {
  const box = remembered ? Math.min(5, previous + 1) : 0;
  return {
    box,
    dueAt: new Date(now.getTime() + [1, 1, 2, 4, 8, 16][box] * 86400000),
  };
}
export function destination(url: string | null) {
  if (
    !url ||
    !/^\/(learn|dashboard|courses)(\/|$|\?)/.test(url) ||
    /[\\\s]|\.\.|%2e/i.test(url)
  )
    return null;
  return url;
}
