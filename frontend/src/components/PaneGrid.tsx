import { useRef, useState } from 'react';
import type { Bar, Box, Side } from '@/lib/layout';

const pct = (v: number) => `${v * 100}%`;

/** Panes are positioned, never re-parented, so their terminals survive moving between tabs. */
export const paneStyle = (b: Box): React.CSSProperties => ({ left: pct(b.x), top: pct(b.y), width: pct(b.w), height: pct(b.h) });

/** Draggable boundaries between neighbouring panes. */
export function Dividers({ bars, onResize }: { bars: Bar[]; onResize(path: number[], sizes: number[]): void }) {
  function drag({ path, i, dir, box, sizes }: Bar, e: React.MouseEvent) {
    e.preventDefault();
    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
    const total = dir === 'row' ? rect.width * box.w : rect.height * box.h;
    const start = dir === 'row' ? e.clientX : e.clientY;
    const a0 = sizes[i], b0 = sizes[i + 1];
    const move = (ev: MouseEvent) => {
      const d = ((dir === 'row' ? ev.clientX : ev.clientY) - start) / total;
      const a = Math.min(Math.max(a0 + d, 0.1), a0 + b0 - 0.1);
      onResize(path, sizes.map((v, j) => (j === i ? a : j === i + 1 ? a0 + b0 - a : v)));
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }
  return bars.map((b) => {
    const at = b.sizes.slice(0, b.i + 1).reduce((a, v) => a + v, 0);
    return (
      <div
        key={`${b.path.join('.')}:${b.i}`}
        onMouseDown={(e) => drag(b, e)}
        className={`absolute z-10 bg-border hover:bg-sky-500 ${b.dir === 'row' ? 'w-1 -translate-x-1/2 cursor-col-resize' : 'h-1 -translate-y-1/2 cursor-row-resize'}`}
        style={
          b.dir === 'row'
            ? { left: pct(b.box.x + at * b.box.w), top: pct(b.box.y), height: pct(b.box.h) }
            : { top: pct(b.box.y + at * b.box.h), left: pct(b.box.x), width: pct(b.box.w) }
        }
      />
    );
  });
}

/** Covers the terminals while a tab is dragged: it joins at the nearest edge of the pane under the pointer. */
export function DropZone({ panes, onDrop }: { panes: Record<string, Box>; onDrop(sid: string, side: Side): void }) {
  const [hit, setHit] = useState<{ sid: string; side: Side } | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  const aim = (e: React.DragEvent) => {
    const r = zone.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const found = Object.entries(panes).find(([, b]) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!found) return null;
    const [sid, b] = found;
    const px = (x - b.x) / b.w, py = (y - b.y) / b.h;
    const d: [Side, number][] = [['left', px], ['right', 1 - px], ['top', py], ['bottom', 1 - py]];
    return { sid, side: d.sort((a, c) => a[1] - c[1])[0][0] };
  };
  const half = ({ sid, side }: { sid: string; side: Side }): React.CSSProperties => {
    const b = panes[sid];
    return paneStyle({
      x: side === 'right' ? b.x + b.w / 2 : b.x,
      y: side === 'bottom' ? b.y + b.h / 2 : b.y,
      w: side === 'left' || side === 'right' ? b.w / 2 : b.w,
      h: side === 'top' || side === 'bottom' ? b.h / 2 : b.h,
    });
  };
  return (
    <div
      ref={zone}
      data-dropzone
      className="absolute inset-0 z-20"
      onDragOver={(e) => {
        e.preventDefault();
        setHit(aim(e));
      }}
      onDragLeave={() => setHit(null)}
      onDrop={(e) => {
        e.preventDefault();
        const to = aim(e);
        if (to) onDrop(to.sid, to.side);
      }}
    >
      {hit && panes[hit.sid] && <div className="pointer-events-none absolute rounded-md bg-brand/20 ring-2 ring-brand ring-inset" style={half(hit)} />}
    </div>
  );
}
