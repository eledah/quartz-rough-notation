// Use an npm alias so this import does not resolve to the Quartz plugin itself.
import { annotate } from "rough-notation-browser";

const svgNS = "http://www.w3.org/2000/svg";
const noteGap = 12;
const maxDrift = 72;
const maxTail = 112;
const edge = 12;
const inkColor = "var(--margin-ink, currentColor)";
const mounted = new WeakMap<HTMLElement, () => void>();

interface Pair {
  note: HTMLElement;
  anchor: HTMLElement;
  passage: HTMLElement;
  refs: HTMLElement[];
  path: SVGPathElement;
  bend: number;
  ink?: ReturnType<typeof annotate>;
  inkSvg?: Element;
  inkKind?: string;
  inkGeometry?: string;
}

interface Placement {
  pair: Pair;
  fragment: DOMRect;
  top: number;
}

function pixels(value: string, fallback: number) {
  const text = value.trim();
  if (text === "0") return 0;
  return /^(?:\d+(?:\.\d+)?|\.\d+)px$/i.test(text) ? parseFloat(text) : fallback;
}

function fragments(element: Element) {
  return Array.from(element.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
}

function clearPlacement(note: HTMLElement) {
  note.classList.remove("margin-positioned");
  note.style.removeProperty("--margin-note-left");
  note.style.removeProperty("--margin-note-top");
}

function clearInk(pair: Pair) {
  pair.ink?.remove();
  pair.ink = pair.inkSvg = pair.inkKind = pair.inkGeometry = undefined;
  pair.anchor.classList.remove("margin-enhanced");
}

function drawInk(pair: Pair, forcedColors: boolean, animate: boolean) {
  const { anchor } = pair;
  if (!anchor.hasAttribute("data-ink")) return;
  const rects = fragments(anchor);
  if (forcedColors || !rects.length || getComputedStyle(anchor).visibility !== "visible") {
    clearInk(pair);
    return;
  }
  const rtl = getComputedStyle(anchor).direction === "rtl";
  const type = anchor.dataset.ink === "circle" && rects.length === 1 ? "circle" : "underline";
  const kind = `${type}:${rtl}`;
  if (pair.inkKind !== kind) {
    clearInk(pair);
    pair.ink = annotate(anchor, {
      type,
      rtl,
      multiline: true,
      animate: false,
      color: inkColor,
      strokeWidth: 1.5,
      padding: 2,
      iterations: 1,
    });
    const svg = anchor.nextElementSibling;
    if (!svg?.matches("svg.rough-annotation")) {
      clearInk(pair);
      return;
    }
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    pair.inkSvg = svg;
    pair.inkKind = kind;
  }
  const origin = pair.inkSvg?.getBoundingClientRect();
  if (!origin || !pair.ink) return;
  const geometry = rects
    .flatMap((rect) => [rect.left - origin.left, rect.top - origin.top, rect.width, rect.height])
    .map((value) => value.toFixed(1))
    .join(",");
  if (pair.inkGeometry !== geometry) {
    pair.ink.animate = animate;
    pair.ink.show();
    // Rough Notation also redraws on resize; only this first show may animate.
    pair.ink.animate = false;
    pair.inkGeometry = geometry;
    anchor.classList.toggle("margin-enhanced", !!pair.inkSvg?.firstElementChild);
  }
}

// Only the final, horizontal approach may enter the article. Don't route it
// through another run of text, a link, or inline media on the same line.
function clearApproach(passage: HTMLElement, from: number, to: number, y: number) {
  const blocks = (rect: DOMRect) =>
    rect.width > 0 && rect.left < to && rect.right > from && rect.top < y + 5 && rect.bottom > y - 5;
  for (const element of passage.querySelectorAll("a, img, svg:not(.rough-annotation), math, video")) {
    if (Array.from(element.getClientRects()).some(blocks)) return false;
  }
  const doc = passage.ownerDocument;
  const walker = doc.createTreeWalker(passage, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    if (Array.from(range.getClientRects()).some(blocks)) return false;
  }
  return true;
}

function connector(placement: Placement, origin: DOMRect, gutterEdge: number) {
  const { pair, fragment } = placement;
  const note = pair.note.getBoundingClientRect();
  const x = fragment.left - 9;
  const y = fragment.top + (pair.anchor === pair.passage ? Math.min(fragment.height / 2, 10) : fragment.height / 2);
  const start = note.right + 3;
  // Finish the curve outside the article, then approach the phrase from the left.
  const turn = Math.min(gutterEdge - 5, x - 6);
  if (turn - start < 8 || x - gutterEdge > 56) return "";
  if (x + 2 > gutterEdge && !clearApproach(pair.passage, gutterEdge - 5, x + 2, y)) return "";
  const inset = Math.min(10, note.height / 2);
  const fromY = Math.max(note.top + inset, Math.min(note.bottom - inset, y + pair.bend));
  const sx = start - origin.left;
  const sy = fromY - origin.top;
  const tx = turn - origin.left;
  const ex = x - origin.left;
  const ey = y - origin.top;
  const span = (tx - sx) * 0.45;
  return `M ${sx} ${sy} C ${sx + span} ${sy}, ${tx - span} ${ey}, ${tx} ${ey} L ${ex} ${ey} M ${ex - 4} ${ey - 2.5} L ${ex} ${ey} L ${ex - 4} ${ey + 2.5}`;
}

function localFragmentId(link: Element | null) {
  const href = link?.getAttribute("href");
  if (!href?.startsWith("#") || href.length === 1) return;
  const target = href.slice(1);
  // Scoped hrefs can contain literal percent escapes from the original ID.
  if (link?.ownerDocument.getElementById(target)) return target;
  try {
    return decodeURIComponent(target);
  } catch {
    return target;
  }
}

function watchPair(pair: Pair, signal: AbortSignal) {
  const { note, anchor, refs, path } = pair;
  const targets = [note, anchor, ...refs];
  const hovered = new Set<HTMLElement>();
  const update = (focus: EventTarget | null) => {
    const active =
      hovered.size > 0 || (focus instanceof Node && targets.some((el) => el.contains(focus)));
    for (const el of [...targets, path]) el.classList.toggle("margin-related", active);
  };
  for (const el of targets) {
    el.addEventListener(
      "pointerenter",
      () => {
        hovered.add(el);
        update(note.ownerDocument.activeElement);
      },
      { signal },
    );
    el.addEventListener(
      "pointerleave",
      () => {
        hovered.delete(el);
        update(note.ownerDocument.activeElement);
      },
      { signal },
    );
    el.addEventListener("focusin", (event) => update(event.target), { signal });
    el.addEventListener("focusout", (event) => update(event.relatedTarget), { signal });
  }
  signal.addEventListener(
    "abort",
    () => {
      for (const el of [...targets, path]) el.classList.remove("margin-related");
    },
    { once: true },
  );
  update(note.ownerDocument.activeElement);
}

/** Enhance one article; the returned disposer is safe to call more than once. */
export function mount(article: HTMLElement): () => void {
  mounted.get(article)?.();
  const doc = article.ownerDocument;
  const window = doc.defaultView as (Window & { addCleanup?: (fn: () => void) => void }) | null;
  if (!window || !article.isConnected) return () => {};

  const anchors = new Map(
    Array.from(article.querySelectorAll<HTMLElement>("[id][data-margin-note]"), (el) => [el.id, el] as const),
  );
  const overlay = doc.createElementNS(svgNS, "svg");
  overlay.setAttribute("class", "margin-connectors");
  overlay.setAttribute("aria-hidden", "true");
  overlay.setAttribute("focusable", "false");
  overlay.style.cssText = "position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible;pointer-events:none";
  overlay.setAttribute("fill", "none");
  overlay.setAttribute("stroke", inkColor);
  overlay.setAttribute("stroke-width", "1.25");
  overlay.setAttribute("stroke-linecap", "round");
  overlay.setAttribute("stroke-linejoin", "round");
  const pairs: Pair[] = [];
  for (const note of article.querySelectorAll<HTMLElement>("aside.margin-note[id][data-margin-anchor]")) {
    let anchor = anchors.get(note.dataset.marginAnchor ?? "");
    const matchesData = anchor?.dataset.marginNote === note.id;
    if (!matchesData) {
      // Quartz scopes transcluded IDs and hrefs, but leaves the margin data attributes unchanged.
      const target = localFragmentId(note.querySelector(":scope > a.margin-back"));
      anchor = target ? anchors.get(target) : undefined;
    }
    const passage = anchor?.closest("p");
    if (!anchor || !passage) continue;
    const refs = Array.from(passage.querySelectorAll<HTMLElement>("a.margin-reference")).filter(
      (ref) => localFragmentId(ref) === note.id,
    );
    if (!matchesData && !refs.length) continue;
    let hash = 0;
    for (const char of note.id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    const path = doc.createElementNS(svgNS, "path");
    path.setAttribute("class", "margin-connector");
    overlay.append(path);
    pairs.push({ note, anchor, passage, refs, path, bend: (hash % 9) - 4 });
  }
  if (!pairs.length) return () => {};
  article.classList.add("has-margin-notes");
  article.append(overlay);

  const controller = new AbortController();
  const { signal } = controller;
  const forcedColors = window.matchMedia("(forced-colors: active)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Pending anchors keep their native highlight until the observer sees them.
  const pendingInk = new Map<Element, boolean>();
  const inkObserver =
    typeof IntersectionObserver === "undefined"
      ? undefined
      : new IntersectionObserver((entries) => {
          for (const { target, isIntersecting } of entries) {
            if (pendingInk.has(target)) pendingInk.set(target, isIntersecting);
          }
          schedule();
        });
  if (inkObserver) {
    for (const { anchor } of pairs) {
      if (anchor.hasAttribute("data-ink")) pendingInk.set(anchor, false);
    }
  }
  const sidebars = Array.from(doc.querySelectorAll(".sidebar"));
  const ancestors: HTMLElement[] = [];
  for (let el: HTMLElement | null = article; el; el = el.parentElement) ancestors.push(el);
  const minHeight = article.style.getPropertyValue("min-height");
  const minHeightPriority = article.style.getPropertyPriority("min-height");
  let extended = false;
  let frame: number | undefined;
  let ready = !doc.fonts;
  let printing = false;

  function restoreHeight() {
    if (!extended) return;
    if (minHeight) article.style.setProperty("min-height", minHeight, minHeightPriority);
    else article.style.removeProperty("min-height");
    extended = false;
  }

  function reset() {
    restoreHeight();
    for (const { note, path } of pairs) {
      clearPlacement(note);
      path.removeAttribute("d");
    }
  }

  function layout() {
    frame = undefined;
    if (signal.aborted || printing || !article.isConnected) return;
    reset();
    const style = getComputedStyle(article);
    const width = pixels(style.getPropertyValue("--margin-width"), 220);
    const gap = pixels(style.getPropertyValue("--margin-gap"), 40);
    const bounds = article.getBoundingClientRect();
    const left = bounds.left - gap - width;
    const laneRight = bounds.left;
    const fits =
      width > 0 &&
      bounds.width > 0 &&
      left >= edge &&
      !sidebars.some((sidebar) =>
        fragments(sidebar).some((rect) => rect.left < laneRight && rect.right > left),
      ) &&
      !ancestors.some((ancestor) => {
        if (getComputedStyle(ancestor).overflowX === "visible") return false;
        const box = ancestor.getBoundingClientRect();
        return left < box.left + ancestor.clientLeft;
      });

    let placements: Placement[] = [];
    if (fits) {
      const x = `${left - bounds.left - article.clientLeft}px`;
      const candidates = new Set(pairs.filter(({ note }) => fragments(note).length > 0));
      for (const { note } of candidates) {
        note.style.setProperty("--margin-note-left", x);
        note.style.setProperty("--margin-note-top", "0px");
        note.classList.add("margin-positioned");
      }

      // Measure at the real gutter width, with candidates out of flow. An inline
      // fallback moves later anchors, so remeasure after each batch of rejections.
      let availableTail = maxTail;
      while (candidates.size) {
        placements = [];
        const box = article.getBoundingClientRect();
        const origin = box.top + article.clientTop;
        const rejected: Pair[] = [];
        let bottom = box.top - noteGap;
        for (const pair of candidates) {
          const { note, anchor } = pair;
          const fragment = fragments(anchor).reduce<DOMRect | undefined>(
            (best, rect) => (!best || rect.left < best.left ? rect : best),
            undefined,
          );
          const height = note.getBoundingClientRect().height;
          const top = Math.max(fragment?.top ?? box.top, bottom + noteGap);
          if (
            !fragment ||
            note.offsetParent !== article ||
            !height ||
            note.scrollWidth > note.clientWidth + 2 ||
            top - fragment.top > maxDrift ||
            top + height + noteGap > box.bottom + availableTail
          ) {
            rejected.push(pair);
            continue;
          }
          placements.push({ pair, fragment, top: top - origin });
          bottom = top + height;
        }
        if (!rejected.length) {
          const tail = Math.max(0, bottom + noteGap - box.bottom);
          if (tail) {
            const height = parseFloat(getComputedStyle(article).height);
            article.style.setProperty("min-height", `${Math.ceil(height + tail)}px`, minHeightPriority);
            extended = true;
            if (article.getBoundingClientRect().bottom + 0.5 < bottom + noteGap) {
              restoreHeight();
              availableTail = 0;
              continue;
            }
          }
          for (const { pair, top } of placements) {
            pair.note.style.setProperty("--margin-note-top", `${top}px`);
          }
          break;
        }
        for (const pair of rejected) {
          clearPlacement(pair.note);
          candidates.delete(pair);
        }
      }
    }

    if (!forcedColors.matches && placements.length) {
      const origin = overlay.getBoundingClientRect();
      const gutterEdge = article.getBoundingClientRect().left;
      const paths = placements.map((placement) => connector(placement, origin, gutterEdge));
      for (const [index, { pair }] of placements.entries()) {
        const path = paths[index];
        if (path) pair.path.setAttribute("d", path);
      }
    }
    for (const pair of pairs) {
      const { anchor } = pair;
      const pending = pendingInk.has(anchor);
      const animate = pending && !reducedMotion.matches && !forcedColors.matches;
      if (animate && !pendingInk.get(anchor)) {
        inkObserver?.observe(anchor);
        continue;
      }
      drawInk(pair, forcedColors.matches, animate);
      if (pending && pair.inkSvg?.firstElementChild) {
        pendingInk.delete(anchor);
        inkObserver?.unobserve(anchor);
      }
    }
  }

  function schedule() {
    if (ready && !printing && !signal.aborted && frame === undefined) {
      frame = doc.defaultView?.requestAnimationFrame(layout);
    }
  }

  for (const pair of pairs) watchPair(pair, signal);
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
  for (const el of new Set([...ancestors, ...sidebars, ...pairs.flatMap(({ note, passage }) => [note, passage])])) {
    observer?.observe(el);
  }
  window.addEventListener("resize", schedule, { signal, passive: true });
  doc.addEventListener("readermodechange", schedule, { signal });
  const imageChanged = (event: Event) => {
    if (event.target instanceof HTMLImageElement) schedule();
  };
  doc.addEventListener("load", imageChanged, { signal, capture: true });
  doc.addEventListener("error", imageChanged, { signal, capture: true });
  forcedColors.addEventListener("change", schedule, { signal });
  reducedMotion.addEventListener("change", () => {
    // Finish any strokes already drawing, then render the pending marks statically.
    if (reducedMotion.matches) {
      for (const { ink } of pairs) ink?.show();
    }
    schedule();
  }, { signal });
  doc.fonts?.addEventListener("loadingdone", schedule, { signal });
  doc.fonts?.addEventListener("loadingerror", schedule, { signal });
  void doc.fonts?.ready.then(() => {
    ready = true;
    schedule();
  });
  window.addEventListener("beforeprint", () => {
    printing = true;
    reset();
    for (const pair of pairs) clearInk(pair);
  }, { signal });
  window.addEventListener("afterprint", () => {
    printing = false;
    schedule();
  }, { signal });

  function dispose() {
    if (signal.aborted) return;
    controller.abort();
    observer?.disconnect();
    inkObserver?.disconnect();
    pendingInk.clear();
    if (frame !== undefined) doc.defaultView?.cancelAnimationFrame(frame);
    reset();
    for (const pair of pairs) clearInk(pair);
    overlay.remove();
    article.classList.remove("has-margin-notes");
    mounted.delete(article);
  }
  if (window.addCleanup) window.addCleanup(dispose);
  else doc.addEventListener("prenav", dispose, { signal });
  mounted.set(article, dispose);
  schedule();
  return dispose;
}
