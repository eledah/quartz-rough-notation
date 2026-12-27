/* eslint-disable no-restricted-syntax -- The two navigation listeners persist for the SPA session. */

type MarginClient = typeof import("./client");

const inkOrNoteSelector = "article :is(mark[data-ink], p[data-margin-note][data-ink], aside.margin-note[data-margin-anchor])";
let current: HTMLElement | null = null;
let dispose: (() => void) | undefined;
let generation = 0;

function reset() {
  generation++;
  current = null;
  const cleanup = dispose;
  dispose = undefined;
  cleanup?.();
}

function sync() {
  const article = document.querySelector(inkOrNoteSelector)?.closest("article");
  const base = window.quartzStaticUrl;
  if (!article || !base) {
    reset();
    return;
  }
  if (article === current) return;

  reset();
  current = article;
  const pending = generation;

  void (async () => {
    try {
      const url = new URL("plugins/rough-notation/client.js?v=3", base).href;
      const { mount }: MarginClient = await import(url);
      // The DOM morph may reuse the article node; connectivity alone does not identify a page.
      if (pending !== generation || !article.isConnected) return;
      dispose = mount(article);
    } catch (error) {
      if (pending !== generation) return;
      reset();
      console.warn("[rough-notation] Could not enhance ink annotations or margin notes.", error);
    }
  })();
}

document.addEventListener("prenav", reset);
document.addEventListener("nav", sync);
// The router's initial nav may have fired before this deferred module finished loading.
sync();

export {};
