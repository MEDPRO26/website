/** Retains the last successful public result and coalesces concurrent reads. */
export function createLastGoodLoader<T>(read: () => Promise<T>, initial: T, retryMs = 30_000, now = Date.now) {
  let lastGood = initial;
  let retryAfter = 0;
  let pending: Promise<T> | undefined;
  return () => {
    if (pending) return pending;
    if (now() < retryAfter) return Promise.resolve(lastGood);
    pending = Promise.resolve().then(read).then((value) => {
      lastGood = value; // An empty successful response must remain authoritative.
      retryAfter = 0;
      return value;
    }).catch(() => {
      retryAfter = now() + retryMs;
      return lastGood;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}
