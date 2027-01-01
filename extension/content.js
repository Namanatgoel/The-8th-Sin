(() => {
  const STORAGE_KEY = 'dailyScroll';
  const FLUSH_DELAY = 750;
  const HOME_PATH = '/home';
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  let timeline;
  let scroller;
  let previousTop;
  let previousHeight;
  let widget;
  let counter;
  let paused = false;
  let saved = {};
  let pending;
  let timer;
  const sending = new Map();

  function localDay() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function render() {
    if (!counter) return;
    const day = localDay();
    const total = saved[day]?.screenfuls ?? 0;
    const label = paused ? 'Paused' : `${number.format(total)} screenfuls today`;
    if (counter.textContent !== label) counter.textContent = label;
  }

  function createWidget() {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      :host { all: initial; position: fixed; inset: auto 16px 16px auto; z-index: 1000; }
      section { display: flex; align-items: center; gap: 14px; padding: 10px 12px;
        border: 1px solid #62566b; border-radius: 12px; color: #fef7ff; background: #221925;
        font: 13px/1.45 system-ui, sans-serif; box-shadow: 0 6px 24px #0004; }
      strong { display: block; color: #ffc578; }
      button { border: 1px solid #62566b; border-radius: 6px; padding: 5px 8px;
        color: inherit; background: transparent; cursor: pointer; font: inherit; }
      button:focus-visible { outline: 2px solid #ffc578; outline-offset: 2px; }
    `);
    shadow.adoptedStyleSheets = [sheet];
    const panel = document.createElement('section');
    panel.setAttribute('aria-label', 'The 8th Sin scroll tracker');
    const details = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = 'The 8th Sin';
    counter = document.createElement('div');
    details.append(title, counter);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = paused ? 'Resume' : 'Pause';
    toggle.addEventListener('click', () => {
      paused = !paused;
      if (paused) flush();
      resetBaseline();
      toggle.textContent = paused ? 'Resume' : 'Pause';
      render();
    });
    panel.append(details, toggle);
    shadow.append(panel);
    document.body.append(host);
    return host;
  }

  function isHome() {
    return location.pathname === HOME_PATH || location.pathname === `${HOME_PATH}/`;
  }

  function findScroller(cell) {
    for (let node = cell.parentElement; node && node !== document.documentElement;
      node = node.parentElement) {
      if (node === document.body) break;
      if (/^(auto|scroll)$/.test(getComputedStyle(node).overflowY)
        && node.scrollHeight > node.clientHeight) return node;
    }
    return document.scrollingElement;
  }

  function resetBaseline() {
    previousTop = scroller?.scrollTop;
    previousHeight = scroller?.clientHeight;
  }

  function refreshTimeline() {
    const column = isHome() && document.querySelector('main [data-testid="primaryColumn"]');
    const cell = column && column.querySelector('[data-testid="cellInnerDiv"]');
    const next = cell ? findScroller(cell) : undefined;
    if (next !== scroller || column !== timeline) {
      timeline = column;
      scroller = next;
      resetBaseline();
    }
    if (scroller && !widget) widget = createWidget();
    if (!scroller && widget) {
      flush();
      widget.remove();
      widget = undefined;
      counter = undefined;
    }
    render();
  }

  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (pending) sending.set(pending.id, pending);
    pending = undefined;
    for (const batch of sending.values()) {
      if (batch.inFlight) continue;
      batch.inFlight = true;
      const { id, day, screenfuls } = batch;
      chrome.runtime.sendMessage({ type: 'scroll-batch', batch: { id, day, screenfuls } })
        .then((response) => {
          if (!response?.saved) throw new Error('Scroll save failed');
          sending.delete(id);
        })
        .catch(() => {
          batch.inFlight = false;
          batch.retries += 1;
          if (batch.retries > 2) sending.delete(id);
          else scheduleFlush();
        });
    }
  }

  function scheduleFlush() {
    if (timer === undefined) timer = setTimeout(flush, FLUSH_DELAY);
  }

  function onScroll(event) {
    if (!isHome() || !scroller?.isConnected || !timeline?.isConnected) {
      refreshTimeline();
      return;
    }
    if (event.target === document ? scroller !== document.scrollingElement
      : event.target !== scroller) return;
    const top = scroller.scrollTop;
    const height = scroller.clientHeight;
    const delta = top - previousTop;
    const resized = height !== previousHeight;
    resetBaseline();
    if (paused || document.hidden || resized || !(height > 0 && delta > 0)) return;

    const day = localDay();
    if (pending && pending.day !== day) flush();
    pending ??= { id: crypto.randomUUID(), day, screenfuls: 0, retries: 0 };
    pending.screenfuls += delta / height;
    scheduleFlush();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return;
    saved = changes[STORAGE_KEY].newValue ?? {};
    render();
  });
  chrome.storage.local.get(STORAGE_KEY).then((result) => {
    saved = result[STORAGE_KEY] ?? {};
    render();
  }).catch(() => {});
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    resetBaseline();
    if (document.hidden) flush();
  });
  window.addEventListener('pagehide', flush);
  window.addEventListener('resize', resetBaseline);
  setInterval(refreshTimeline, 500);
  refreshTimeline();
})();
