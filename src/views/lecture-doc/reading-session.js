import { addReadingTime, saveReading } from '../../utils/reading-history.js';

const IDLE_MS = 120_000;
const SAVE_MS = 15_000;
const ANCHOR = '.typst-source-anchor';
const INSET = 24;

// Typst 的源码锚点是 display: contents，测量它包裹的实际排版元素。
function capture(viewport, root) {
  const range = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
  const progress = range ? Math.max(0, Math.min(1, viewport.scrollTop / range)) : 0;
  const position = {
    progress,
    scrollable: range > 0,
    anchor: null
  };
  if (!root || !progress || progress === 1) {
    return position;
  }
  const top = viewport.getBoundingClientRect().top + INSET;
  const bounds = root.getBoundingClientRect();
  const hit = document.elementFromPoint(bounds.left + bounds.width / 2, top);
  const anchor = hit?.closest(ANCHOR);
  if (!anchor || !root.contains(anchor)) {
    return position;
  }
  // 引用卡片里也有嵌套的 Typst 文档，位置始终相对于当前讲义。
  let block = anchor;
  let parent = block.parentElement?.closest(ANCHOR);
  while (parent && root.contains(parent)) {
    block = parent;
    parent = parent.parentElement?.closest(ANCHOR);
  }
  const rect = block.firstElementChild?.getBoundingClientRect();
  if (rect?.height && rect.top <= top && top <= rect.bottom) {
    position.anchor = {
      start: Number(block.dataset.sourceStart),
      offset: (top - rect.top) / rect.height
    };
  }
  return position;
}

function restore(viewport, root, saved) {
  const range = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
  let top = range * (saved?.progress || 0);
  const anchor = saved?.anchor;
  if (root && Number.isSafeInteger(anchor?.start) && Number.isFinite(anchor.offset)) {
    const block = root.querySelector(
      `:scope > .typst-document > .typst-content > [data-source-start="${anchor.start}"] > :first-child`
    );
    const rect = block?.getBoundingClientRect();
    if (rect?.height) {
      top =
        viewport.scrollTop +
        rect.top -
        viewport.getBoundingClientRect().top +
        rect.height * anchor.offset -
        INSET;
    }
  }
  viewport.scrollTop = Math.max(0, Math.min(range, top));
}

export function trackReading({ viewport, root, scope, book, saved, onError }) {
  let lastInput = Date.now();
  let since = null;
  let scrollTimer;
  let settling;
  let resize;
  let dirty = false;
  let position = saved;
  const overlays = [...document.querySelectorAll('.m-backdrop.is-fixed')];
  const events = new AbortController();
  const listen = (target, type, handler) =>
    target.addEventListener(type, handler, {
      passive: true,
      signal: events.signal
    });

  function finishRestore() {
    clearTimeout(settling);
    resize?.disconnect();
    resize = null;
  }

  function flush() {
    clearTimeout(scrollTimer);
    const now = Date.now();
    const until = Math.min(now, lastInput + IDLE_MS);
    const totals = new Map();
    if (since !== null) {
      addReadingTime(totals, since, until);
      since = now;
    }
    if (!dirty && !totals.size) {
      return;
    }
    const snapshot = capture(viewport, root);
    if (!snapshot.anchor && snapshot.progress === position?.progress) {
      snapshot.anchor = position.anchor;
    }
    position = snapshot;
    dirty = false;
    saveReading(
      scope,
      {
        ...book,
        ...snapshot,
        updatedAt: until
      },
      totals
    ).catch(onError);
  }

  function pause() {
    flush();
    since = null;
  }

  function resume() {
    if (
      since === null &&
      document.visibilityState === 'visible' &&
      document.hasFocus() &&
      !covered()
    ) {
      lastInput = since = Date.now();
      dirty = true;
      flush();
    }
  }

  function covered() {
    return overlays.some((element) => element.classList.contains('is-open'));
  }

  function input() {
    finishRestore();
    resume();
    if (since !== null) {
      const now = Date.now();
      if (now - lastInput > IDLE_MS) {
        flush();
      }
      lastInput = now;
    }
  }

  function scroll() {
    if (since === null || resize) {
      return;
    }
    input();
    dirty = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(flush, 400);
  }

  restore(viewport, root, saved);
  // 字体、动画和目录会在首帧后改变文档高度。用户一旦操作就停止校正。
  if (saved?.progress && typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(() => {
      if (resize) {
        restore(viewport, root, saved);
      }
    });
    resize.observe(viewport);
    resize.observe(viewport.querySelector('.reading-content-wrap'));
    settling = setTimeout(finishRestore, 3000);
  }
  listen(viewport, 'scroll', scroll);
  listen(viewport, 'scrollend', () => {
    if (dirty) {
      flush();
    }
  });
  listen(viewport, 'wheel', input);
  listen(viewport, 'pointerdown', input);
  listen(window, 'keydown', input);
  listen(window, 'blur', pause);
  listen(window, 'focus', resume);
  listen(window, 'pagehide', pause);
  listen(window, 'pageshow', resume);
  listen(document, 'visibilitychange', () => (document.hidden ? pause() : resume()));
  // 更新日志、解锁等全屏浮层打开时，正文并不可读。
  const observer = new MutationObserver(() => (covered() ? pause() : resume()));
  for (const overlay of overlays) {
    observer.observe(overlay, {
      attributeFilter: ['class']
    });
  }
  const timer = setInterval(flush, SAVE_MS);
  resume();

  return () => {
    events.abort();
    observer.disconnect();
    finishRestore();
    clearInterval(timer);
    pause();
  };
}
