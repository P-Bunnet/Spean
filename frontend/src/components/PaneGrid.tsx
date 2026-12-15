import { useRef, useState } from 'react';

export type Dir = 'row' | 'col';
export type Side = 'left' | 'right' | 'top' | 'bottom';

/** Each pane's size as a fraction: the dragged sizes while they still match the pane count. */
export const fractions = (n: number, sizes?: number[]) => (sizes?.length === n ? sizes : Array<number>(n).fill(1 / n));

/** Where pane i of a tab sits. Panes are positioned, never re-parented, so their terminals survive moving between tabs. */
export function paneRect(dir: Dir, sizes: number[], i: number): React.CSSProperties {
  const start = `${sizes.slice(0, i).reduce((a, b) => a + b, 0) * 100}%`;
  const size = `${sizes[i] * 100}%`;
  return dir === 'row' ? { left: start, width: size, top: 0, bottom: 0 } : { top: start, height: size, left: 0, right: 0 };
}

/** Draggable boundaries between neighbouring panes. */
export function Dividers({ dir, sizes, onResize }: { dir: Dir; sizes: number[]; onResize(sizes: number[]): void }) {
  function drag(i: number, e: React.MouseEvent) {
    e.preventDefault();
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const total = dir === 'row' ? rect.width : rect.height;
    const start = dir === 'row' ? e.clientX : e.clientY;
    const a0 = sizes[i], b0 = sizes[i + 1];
    const move = (ev: MouseEvent) => {
      const d = ((dir === 'row' ? ev.clientX : ev.clientY) - start) / total;
      const a = Math.min(Math.max(a0 + d, 0.1), a0 + b0 - 0.1);
      onResize(sizes.map((v, j) => (j === i ? a : j === i + 1 ? a0 + b0 - a : v)));
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }
  let at = 0;
  return sizes.slice(0, -1).map((v, i) => {
    at += v;
    return (
      <div
        key={i}
        onMouseDown={(e) => drag(i, e)}
        className={`absolute z-10 bg-border hover:bg-sky-500 ${dir === 'row' ? 'inset-y-0 w-1 -translate-x-1/2 cursor-col-resize' : 'inset-x-0 h-1 -translate-y-1/2 cursor-row-resize'}`}
        style={dir === 'row' ? { left: `${at * 100}%` } : { top: `${at * 100}%` }}
      />
    );
  });
}

const half: Record<Side, string> = { left: 'inset-y-0 left-0 w-1/2', right: 'inset-y-0 right-0 w-1/2', top: 'inset-x-0 top-0 h-1/2', bottom: 'inset-x-0 bottom-0 h-1/2' };

/** Covers the terminals while a tab is dragged: the nearest edge is where it will join. */
export function DropZone({ onDrop }: { onDrop(side: Side): void }) {
  const [side, setSide] = useState<Side | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const nearest = (e: React.DragEvent): Side => {
    const r = box.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const d: [Side, number][] = [['left', x], ['right', 1 - x], ['top', y], ['bottom', 1 - y]];
    return d.sort((a, b) => a[1] - b[1])[0][0];
  };
  return (
    <div
      ref={box}
      data-dropzone
      className="absolute inset-0 z-20"
      onDragOver={(e) => {
        e.preventDefault();
        setSide(nearest(e));
      }}
      onDragLeave={() => setSide(null)}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(nearest(e));
      }}
    >
      {side && <div className={`pointer-events-none absolute rounded-md bg-brand/20 ring-2 ring-brand ring-inset ${half[side]}`} />}
    </div>
  );
}
