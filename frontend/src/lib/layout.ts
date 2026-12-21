/** How a tab's panes are arranged: a pane (its sid), or a row / column of further layouts. */
export type Layout = string | { dir: 'row' | 'col'; sizes: number[]; kids: Layout[] };
export type Side = 'left' | 'right' | 'top' | 'bottom';
export type Box = { x: number; y: number; w: number; h: number }; // fractions of the terminal area
export type Bar = { path: number[]; i: number; dir: 'row' | 'col'; box: Box; sizes: number[] };

/** Puts `add` on one side of the pane `at`. */
export function insert(l: Layout, at: string, add: Layout, side: Side): Layout {
  const dir = side === 'left' || side === 'right' ? 'row' : 'col';
  const first = side === 'left' || side === 'top';
  if (l === at) return { dir, sizes: [0.5, 0.5], kids: first ? [add, l] : [l, add] };
  if (typeof l === 'string') return l;
  const i = l.kids.indexOf(at);
  if (i < 0 || l.dir !== dir) return { ...l, kids: l.kids.map((k) => insert(k, at, add, side)) };
  // same direction: become a sibling and share the target's space
  const kids = [...l.kids];
  const sizes = [...l.sizes];
  kids.splice(first ? i : i + 1, 0, add);
  sizes.splice(i, 1, sizes[i] / 2, sizes[i] / 2);
  return { dir, sizes, kids };
}

/** Takes a pane out; a row or column left with one child becomes that child. */
export function remove(l: Layout, sid: string): Layout | null {
  if (typeof l === 'string') return l === sid ? null : l;
  const kept = l.kids.map((k, i) => ({ k: remove(k, sid), size: l.sizes[i] })).filter((x): x is { k: Layout; size: number } => x.k !== null);
  if (kept.length < 2) return kept[0]?.k ?? null;
  const total = kept.reduce((a, x) => a + x.size, 0);
  return { dir: l.dir, sizes: kept.map((x) => x.size / total), kids: kept.map((x) => x.k) };
}

export function resize(l: Layout, path: number[], sizes: number[]): Layout {
  if (typeof l === 'string') return l;
  if (!path.length) return { ...l, sizes };
  return { ...l, kids: l.kids.map((k, i) => (i === path[0] ? resize(k, path.slice(1), sizes) : k)) };
}

/** Where every pane and divider sits. */
export function arrange(l: Layout, box: Box = { x: 0, y: 0, w: 1, h: 1 }, path: number[] = [], panes: Record<string, Box> = {}, bars: Bar[] = []) {
  if (typeof l === 'string') panes[l] = box;
  else {
    let at = 0;
    l.kids.forEach((k, i) => {
      const s = l.sizes[i];
      arrange(k, l.dir === 'row' ? { ...box, x: box.x + at * box.w, w: s * box.w } : { ...box, y: box.y + at * box.h, h: s * box.h }, [...path, i], panes, bars);
      at += s;
      if (i < l.kids.length - 1) bars.push({ path, i, dir: l.dir, box, sizes: l.sizes });
    });
  }
  return { panes, bars };
}
