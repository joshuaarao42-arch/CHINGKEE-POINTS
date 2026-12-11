let chain: Promise<unknown> = Promise.resolve();

const LOCK_NAME = 'chingkeetea-write';

export const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (locks) return locks.request(LOCK_NAME, task);
  const run = chain.then(task, task);
  chain = run.catch(() => undefined);
  return run;
};
