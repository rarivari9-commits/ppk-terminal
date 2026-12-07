// Preserve bold phrases inside captions while treating all author text as plain text.
window.PPKArchiveCaption = function renderCaption(container, text) {
  let start=0;
  for (const match of text.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const emphasis=document.createElement('strong');
    emphasis.textContent=match[1];
    container.append(text.slice(start,match.index),emphasis);
    start=match.index+match[0].length;
  }
  container.append(text.slice(start));
};
