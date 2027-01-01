import { applyScrollBatch, isScrollBatch, STORAGE_KEY } from './totals.js';

let writes = Promise.resolve();

async function saveBatch(batch) {
  const { [STORAGE_KEY]: days = {} } = await chrome.storage.local.get(STORAGE_KEY);
  const updated = applyScrollBatch(days, batch);
  if (updated !== days) await chrome.storage.local.set({ [STORAGE_KEY]: updated });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'scroll-batch' || sender.frameId !== 0
    || new URL(sender.url ?? 'about:blank').origin !== 'https://x.com'
    || !isScrollBatch(message.batch)) return;

  const write = writes.then(() => saveBatch(message.batch));
  writes = write.catch(() => {});
  write.then(() => respond({ saved: true }), () => respond({ saved: false }));
  return true;
});
