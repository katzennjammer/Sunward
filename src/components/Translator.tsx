"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/lang";

/**
 * Shows the whole site in Chinese (Traditional, Hong Kong), the default,
 * until the visitor picks EN in the header. The pages stay written in English; this swaps each
 * piece of text for its Chinese from a hand-written dictionary as it appears
 * (and swaps it back for English). Text people write (answers, new topics)
 * isn't in the dictionary: once the site's AI is switched on it is translated
 * by /api/translate, until then it stays in English.
 *
 * It only ever changes the words inside text nodes (and a few attributes),
 * never the page's structure, so React keeps working underneath. A sentence
 * split across several nodes ("<b>12</b> questions") is translated whole when
 * the dictionary has it: the first node gets the Chinese, the others empty.
 * Mark anything that must stay as written with translate="no".
 */

type Dict = { translate: (en: string) => string | null };

const SKIP = 'script,style,noscript,code,pre,textarea,[translate="no"],[contenteditable="true"]';
const ATTR_SKIP = '[translate="no"],[contenteditable="true"]';
const INTERACTIVE = "a,button,input,select,textarea,label,[role=button]";
/** A sentence is only joined up inside one line of text: never across boxes, paragraphs or drawings. */
const BLOCKY = "div,p,li,ul,ol,dl,section,article,header,footer,nav,aside,main,h1,h2,h3,h4,h5,h6,table,form,fieldset,blockquote,figure,details,summary,svg,canvas";

/**
 * Only text React has already set up may change: text streamed in a moment
 * later is checked against the server's English when React takes it over,
 * and a difference makes React throw it away and draw it again.
 */
let fiberKey: string | null = null;
function owned(el: Element) {
  if (!fiberKey) fiberKey = Object.keys(el).find((k) => k.startsWith("__reactFiber$")) ?? null;
  return !!fiberKey && fiberKey in el;
}
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const LETTERS = /[A-Za-z]/;

const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[‘’]/g, "'").trim();

const orig = new WeakMap<Text, string>();
const shown = new WeakMap<Text, string>();
const touched = new Set<Text>();
const attrOrig = new WeakMap<Element, Record<string, string>>();
const attrShown = new WeakMap<Element, Record<string, string>>();
const touchedEls = new Set<Element>();
let titleOrig: string | null = null;
let titleShown: string | null = null;

/** The English behind a text node (what React wrote, even after we replaced it). */
function english(t: Text) {
  const v = t.nodeValue ?? "";
  if (shown.has(t) && shown.get(t) === v) return orig.get(t) ?? v;
  orig.set(t, v);
  shown.delete(t);
  return v;
}

function write(t: Text, value: string) {
  if (t.nodeValue !== value) t.nodeValue = value;
  shown.set(t, value);
  touched.add(t);
}

/** Chinese with the English's leading and trailing spaces (they separate it from its neighbours). */
const keepSpaces = (en: string, zh: string) => (/^\s/.test(en) ? " " : "") + zh + (/\s$/.test(en) ? " " : "");

function textNodes(root: Node) {
  const out: Text[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) out.push(w.currentNode as Text);
  return out;
}

/**
 * The biggest element around `el` (a few levels up, with no links or buttons
 * inside) whose whole sentence the dictionary knows, e.g. a paragraph with a
 * highlighted word in it.
 */
function findBlock(el: Element, dict: Dict) {
  if (el.closest("svg")) return null;
  let best: { root: Element; texts: Text[]; zh: string } | null = null;
  let cur: Element | null = el;
  for (let depth = 0; cur && cur !== document.body && depth < 5; depth++, cur = cur.parentElement) {
    if ((cur.textContent?.length ?? 0) > 1500 || cur.querySelector(INTERACTIVE) || cur.querySelector(SKIP) || cur.querySelector(BLOCKY) || !owned(cur)) break;
    const texts = textNodes(cur).filter((t) => (t.nodeValue ?? "").trim() || shown.has(t));
    const full = norm(texts.map(english).join(""));
    if (full.length > 900) break;
    if (texts.length < 2) continue;
    const zh = dict.translate(full);
    if (zh) best = { root: cur, texts, zh };
  }
  return best;
}

/**
 * Puts a whole sentence's Chinese back into its pieces. A highlighted word
 * inside it ("<mark>same time</mark>") keeps its highlight when its own
 * Chinese appears in the sentence; otherwise the sentence goes in the first
 * piece, and any wrapper left empty is hidden (so no empty highlight shows).
 */
function writeBlock(block: { root: Element; texts: Text[]; zh: string }, dict: Dict) {
  const { root, texts, zh } = block;
  const parts = new Map<Text, string>();
  let cursor = 0;
  let pending: Text[] = []; // pieces outside highlights waiting for the text before the next highlight
  let ok = true;
  for (const t of texts) {
    if (t.parentElement === root) {
      pending.push(t);
      continue;
    }
    // A number or symbol in its own styled piece ("<b>17</b> questions") stays as it is.
    const en = norm(english(t));
    const inner = LETTERS.test(en) ? dict.translate(en) : en;
    const at = inner ? zh.indexOf(inner, cursor) : -1;
    if (!inner || at < 0) {
      ok = false;
      break;
    }
    pending.forEach((p, i) => parts.set(p, i === 0 ? zh.slice(cursor, at) : ""));
    pending = [];
    parts.set(t, inner);
    cursor = at + inner.length;
  }
  if (ok) {
    if (pending.length) pending.forEach((p, i) => parts.set(p, i === 0 ? zh.slice(cursor) : ""));
    else if (cursor < zh.length) ok = false; // Chinese left over with nowhere to go
  }
  if (!ok) {
    parts.clear();
    const first = texts.find((x) => LETTERS.test(english(x))) ?? texts[0];
    for (const x of texts) parts.set(x, x === first ? keepSpaces(english(x), zh) : "");
  }
  for (const [x, v] of parts) {
    write(x, v);
    const wrap = x.parentElement;
    if (wrap && wrap !== root) {
      if (!v && !wrap.textContent?.trim()) wrap.setAttribute("data-sw-empty", "");
      else wrap.removeAttribute("data-sw-empty");
      touchedEls.add(wrap);
    }
  }
}

/** Translates everything React has set up; true when some text had to wait for React (try again shortly). */
function translatePage(dict: Dict, misses: Set<string>) {
  const handled = new Set<Text>();
  let waiting = false;
  for (const t of textNodes(document.body)) {
    if (handled.has(t)) continue;
    const parent = t.parentElement;
    if (!parent || parent.closest(SKIP)) continue;
    if (!owned(parent)) {
      if (LETTERS.test(t.nodeValue ?? "")) waiting = true;
      continue;
    }
    const en = english(t);
    if (!LETTERS.test(en)) continue;
    const block = findBlock(parent, dict);
    if (block) {
      for (const x of block.texts) handled.add(x);
      writeBlock(block, dict);
      continue;
    }
    handled.add(t);
    const zh = dict.translate(norm(en));
    if (zh) write(t, keepSpaces(en, zh));
    else {
      if (shown.has(t)) write(t, en);
      const key = norm(en);
      if (key.length >= 12 && key.includes(" ")) misses.add(key);
    }
  }
  // Placeholders, labels for screen readers, tooltips and image descriptions.
  for (const el of document.body.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(","))) {
    if (el.closest(ATTR_SKIP)) continue;
    if (!owned(el)) {
      waiting = true;
      continue;
    }
    const o = attrOrig.get(el) ?? {};
    const s = attrShown.get(el) ?? {};
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v === null) continue;
      const en = s[a] === v ? o[a] : v;
      o[a] = en;
      const zh = LETTERS.test(en) ? dict.translate(norm(en)) : null;
      const next = zh ?? en;
      if (v !== next) el.setAttribute(a, next);
      s[a] = next;
    }
    attrOrig.set(el, o);
    attrShown.set(el, s);
    touchedEls.add(el);
  }
  // The tab's title ("All topics · Sunward").
  const title = document.title;
  const enTitle = title === titleShown && titleOrig !== null ? titleOrig : title;
  titleOrig = enTitle;
  titleShown = dict.translate(norm(enTitle)) ?? enTitle;
  if (title !== titleShown) document.title = titleShown;
  return waiting;
}

/** Back to English: every node and attribute we changed, unless React has written something newer since. */
function restore() {
  for (const t of touched) if (t.isConnected && shown.get(t) === t.nodeValue) t.nodeValue = orig.get(t) ?? t.nodeValue;
  touched.clear();
  for (const el of touchedEls) {
    el.removeAttribute("data-sw-empty");
    const o = attrOrig.get(el);
    const s = attrShown.get(el);
    if (el.isConnected && o && s) for (const a of ATTRS) if (a in o && el.getAttribute(a) === s[a]) el.setAttribute(a, o[a]);
    attrOrig.delete(el);
    attrShown.delete(el);
  }
  touchedEls.clear();
  if (titleOrig !== null && document.title === titleShown) document.title = titleOrig;
  titleOrig = titleShown = null;
}

export function Translator() {
  const lang = useLang();

  useEffect(() => {
    const html = document.documentElement;
    if (lang !== "zh") {
      restore();
      html.classList.remove("sw-zh-pending");
      return;
    }
    let cancelled = false;
    let frame = 0;
    let observer: MutationObserver | null = null;
    let missTimer = 0;
    let retryTimer = 0;
    let retries = 0;
    const misses = new Set<string>();
    void import("@/i18n/zh").then(({ makeDict, translateMisses }) => {
      if (cancelled) return;
      const dict = makeDict();
      const run = () => {
        frame = 0;
        observer?.disconnect();
        const waiting = translatePage(dict, misses);
        html.classList.remove("sw-zh-pending");
        // Parts React hasn't taken over yet: look again shortly (it doesn't change the page when it does).
        clearTimeout(retryTimer);
        if (waiting && retries++ < 40) retryTimer = window.setTimeout(schedule, 250);
        observer?.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
        observer?.observe(document.head, { subtree: true, childList: true, characterData: true });
        // Text no dictionary knows (people's answers): ask the AI, then go again.
        if (misses.size && !missTimer)
          missTimer = window.setTimeout(() => {
            missTimer = 0;
            const batch = [...misses];
            misses.clear();
            void translateMisses(batch).then((any) => any && !cancelled && schedule());
          }, 400);
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(run);
      };
      observer = new MutationObserver(() => {
        retries = 0;
        schedule();
      });
      run();
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(missTimer);
      clearTimeout(retryTimer);
    };
  }, [lang]);

  return null;
}
