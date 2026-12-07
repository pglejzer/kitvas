// Async work over a list, a few items at once, with the answers in the list's order.

/**
 * `run` over each item, at most `limit` at once; the results come in the order of `items`,
 * whatever order the work ends in. The first error rejects, as `Promise.all` does, and no item
 * starts after it.
 */
export async function pool<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  // One queue for every worker: each takes the next item when it is free.
  const queue = items.entries();
  let failed = false;
  const worker = async (): Promise<void> => {
    for (const [index, item] of queue) {
      if (failed) return;
      try {
        results[index] = await run(item, index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
