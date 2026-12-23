import {$, clamp, icon, toast} from './ui.js';
import {cleanText, definition, annotations, chunks, prepare, polish} from './glossary.js';

const maxLength = 6000, idleDelay = 90000;
let enabled = localStorage.getItem('selectionTranslation') !== 'off';
let worker, pending, current, idleTimer, deadline, selectionTimer, dismissCitation;
let dragging = false;
const box = $('translation');

function release() {
  clearTimeout(idleTimer);
  clearTimeout(deadline);
  worker?.terminate();
  worker = pending = null;
}

export function closeTranslation() {
  if (!current && !selectionTimer) return false;
  clearTimeout(selectionTimer);
  selectionTimer = current = null;
  box.hidden = true;
  $('mtResult').textContent = $('mtSource').textContent = '';
  $('mtTerms').replaceChildren();
  return true;
}

export function stopTranslation() {
  closeTranslation();
  release();
  dragging = false;
}

// Pick the side with room for the translation. The pointer follows the
// corresponding end of the selected lines, even for backwards selections.
function place() {
  const {first, last, above} = current;
  const anchor = above ? first : last;
  const cx = (anchor.left + anchor.right) / 2;
  const room = above ? first.top : innerHeight - last.bottom;
  box.style.maxHeight = Math.min(445, innerHeight - 22, Math.max(145, room - 21)) + 'px';
  const w = box.offsetWidth, h = box.offsetHeight;
  const left = clamp(cx - w * .38, 12, innerWidth - w - 12);
  const top = above ? first.top - h - 11 : last.bottom + 11;
  const y = clamp(top, 10, innerHeight - h - 10);
  box.style.left = left + 'px';
  box.style.top = y + 'px';
  box.style.setProperty('--tip', clamp(cx - left, 20, w - 20) + 'px');
  box.classList.toggle('above', above);
  box.classList.toggle('noTip', Math.abs(top - y) > 1);
}

function display(text, waiting = false, retry = false) {
  $('mtResult').textContent = text;
  $('mtResult').classList.toggle('waiting', waiting);
  $('mtCopy').disabled = waiting;
  $('mtRetry').hidden = !retry;
  place();
}

function fail() {
  const job = pending?.job;
  release();
  if (current && (!job || current === job)) {
    display('本机翻译未完成，请重试或选短一点的内容。', true, true);
  } else pump();
}

function ready({data}) {
  if (!pending) return;
  clearTimeout(deadline);
  if (data.error) return fail();
  const {job, part, restore} = pending;
  pending = null;
  idleTimer = setTimeout(release, idleDelay);
  if (job === current) {
    const result = restore(data.result);
    if (result === null) {
      // Retry unmodified English if any terminology marker was lost.
      job.plain = true;
    } else {
      job.output += polish(part, result);
      job.index++;
      job.plain = false;
      display(job.output, job.index < job.parts.length);
    }
  }
  pump();
}

// Only one chunk can be in flight. Re-selecting replaces all queued work.
// Even a long paragraph therefore can't delay a new selection by more than
// the chunk already being processed.
function pump() {
  const job = current;
  if (pending || !job?.parts || job.index >= job.parts.length) return;
  clearTimeout(idleTimer);
  const part = job.parts[job.index];
  const {input, restore} = job.plain ? {input: part, restore: value => value} : prepare(part);
  pending = {job, part, restore};
  try {
    if (!worker) {
      const instance = new Worker('./translation.worker.js');
      instance.onmessage = e => { if (worker === instance) ready(e) };
      instance.onerror = () => { if (worker === instance) fail() };
      worker = instance;
    }
    deadline = setTimeout(fail, 25000);
    worker.postMessage({text: input});
  } catch { fail() }
}

function start() {
  const {text} = current;
  $('mtCopy').innerHTML = icon('Copy', 15) + '复制';
  $('mtBody').scrollTop = 0;
  $('mtTerms').replaceChildren();
  const term = definition(text);
  const compact = !!term || (text.length <= 58 && text.split(' ').length <= 5);
  box.classList.toggle('compact', compact);
  box.hidden = false;
  $('mtSource').hidden = !compact;
  $('mtSource').textContent = compact ? text : '';
  $('mtBadge').textContent = term && !term.academic ? '专业术语' : '离线';
  $('mtTerms').hidden = true;
  if (term) return display(term.zh);
  if (text.length > maxLength) return display('这次选中的内容较长，请分段选择，每次最多 6000 个字符。', true);
  if (!compact) {
    for (const {en, zh} of annotations(text)) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = en;
      dt.lang = 'en';
      dd.textContent = zh;
      $('mtTerms').append(dt, dd);
    }
    $('mtTerms').hidden = !$('mtTerms').childElementCount;
  }
  display(worker ? '正在翻译…' : '正在加载本机翻译模型…', true);
  Object.assign(current, {parts: chunks(text), index: 0, output: '', plain: false});
  pump();
}

function showSelection() {
  selectionTimer = null;
  if (!enabled || dragging || $('reader').hidden || $('dialog').open) return;
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  if (!$('pages').contains(range.startContainer) || !$('pages').contains(range.endContainer)) return;
  const text = cleanText(sel.toString());
  const letters = text.match(/[a-z]/gi)?.length ?? 0;
  if (!letters || (text.match(/\p{Script=Han}/gu)?.length ?? 0) > letters) return;
  const viewport = $('scroller').getBoundingClientRect();
  const rects = Array.from(range.getClientRects()).filter(r => r.width && r.height &&
    r.bottom > viewport.top && r.top < viewport.bottom && r.right > viewport.left && r.left < viewport.right);
  if (!rects.length) return;
  const first = rects[0], last = rects.at(-1);
  const below = innerHeight - last.bottom;
  dismissCitation();
  current = {text, first, last, above: below < (text.length <= 35 ? 165 : 345) && first.top > below};
  start();
}

function schedule() {
  clearTimeout(selectionTimer);
  selectionTimer = setTimeout(showSelection, 85);
}

function updateButton() {
  const b = $('translateToggle');
  b.setAttribute('aria-pressed', String(enabled));
  b.title = enabled ? '划词翻译已开启 · 选中英文即可在本机翻译，点击关闭' : '开启划词翻译 · 英语 → 简体中文';
}

async function copyTranslation() {
  const job = current, text = $('mtResult').textContent;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy') } finally { t.remove() }
    if (!ok) return toast('可选中译文后按 Ctrl+C 复制');
  }
  if (current === job) $('mtCopy').innerHTML = icon('Check', 15) + '已复制';
}

export function initTranslation(closePopup) {
  dismissCitation = closePopup;
  updateButton();
  $('translateToggle').onclick = () => {
    enabled = !enabled;
    localStorage.setItem('selectionTranslation', enabled ? 'on' : 'off');
    if (!enabled) stopTranslation();
    updateButton();
    toast(enabled ? '已开启划词翻译，选中英文即可离线翻译' : '已关闭划词翻译', 1700);
  };
  $('mtCopy').onclick = copyTranslation;
  $('mtClose').onclick = closeTranslation;
  $('mtRetry').onclick = start;
  document.addEventListener('pointerdown', e => {
    if (box.contains(e.target)) return;
    closeTranslation();
    dragging = enabled && e.button === 0 && !!e.target.closest('#pages .textLayer');
  });
  document.addEventListener('pointercancel', () => { dragging = false });
  document.addEventListener('pointerup', () => {
    if (dragging && !getSelection().isCollapsed) schedule();
    dragging = false;
  });
  document.addEventListener('selectionchange', () => {
    if (!enabled || dragging || $('reader').hidden) return;
    const sel = getSelection();
    if (sel.isCollapsed || !$('pages').contains(sel.anchorNode)) return;
    if (current) closeTranslation();
    schedule();
  });
  window.addEventListener('blur', () => { dragging = false });
  // A short card should not trap wheel events over the paper. Let a long
  // translation scroll independently without moving the original selection.
  box.addEventListener('wheel', e => {
    const body = $('mtBody');
    if (e.ctrlKey || body.scrollHeight > body.clientHeight) return;
    const sc = $('scroller');
    const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? sc.clientHeight : 1;
    closeTranslation();
    sc.scrollBy(e.deltaX * unit, e.deltaY * unit);
  }, {passive: true});
}
