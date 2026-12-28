import type { Terminal } from '@xterm/xterm';

// One Khmer syllable: a base letter, then its subscripts (្ + letter), vowels and signs.
const syllable = /[\u1780-\u17b3](?:\u17d2[\u200c\u200d]?[\u1780-\u17b3]|[\u17b4-\u17d1\u17d3\u17dd\u200b-\u200d])+/g;
const khmer = /[\u1780-\u17ff]/;

/** Makes xterm draw each Khmer syllable as one piece. It draws cell by cell otherwise, which tears subscripts
 * and vowels off their letter. Per syllable, not per word, so text stays on the columns the shell expects.
 * Call after open(); returns a cleanup.
 * ponytail: xterm splits a syllable again while the cursor or a selection edge is inside it. */
export function drawKhmer(t: Terminal): () => void {
  t.registerCharacterJoiner((text) => Array.from(text.matchAll(syllable), (m) => [m.index, m.index + m[0].length]));
  const rows = t.element?.querySelector('.xterm-rows');
  if (!rows) return () => {};
  const fix = new MutationObserver((changes) => {
    for (const row of new Set(changes.map((c) => c.target as HTMLElement))) {
      if (row === rows) continue;
      const has = khmer.test(row.textContent ?? '');
      row.style.overflow = has ? 'visible' : 'hidden'; // subscripts hang below the row; xterm clips them
      if (!has) continue;
      for (const span of row.children as HTMLCollectionOf<HTMLElement>) {
        // xterm fits text to its columns with letter-spacing, which WebKit also applies inside a syllable.
        // Put the same space after the syllable instead.
        const gap = parseFloat(span.style.letterSpacing);
        if (!gap || span.textContent?.replace(syllable, '') !== '') continue;
        span.style.letterSpacing = '0';
        span.style[gap > 0 ? 'paddingRight' : 'marginRight'] = `${gap}px`;
      }
    }
  });
  fix.observe(rows, { childList: true, subtree: true });
  return () => fix.disconnect();
}
