(() => {
  document.querySelector('[data-act="closeRef"]')?.click();
  const node = [...document.querySelectorAll('#pages .textLayer span')]
    .find(e => e.textContent.includes('From Attention to the Transformer'));
  const range = new Range();
  range.selectNodeContents(node);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(range);
  return s.toString();
})();
