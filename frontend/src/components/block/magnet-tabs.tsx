// Adapted from obsidianui.dev Magnet Tabs (MIT): sliding underline + hover highlight
// via motion layoutId. Extended with a close button and a "closed" (dead session) style.
import { useState } from 'react';
import { motion } from 'motion/react';
import { X, type LucideIcon } from 'lucide-react';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu';

export type MagnetTab = { id: string; label: string; closed?: boolean; activity?: 'output' | 'bell' };

type Props = {
  tabs: MagnetTab[];
  activeId?: string;
  onSelect(id: string): void;
  onClose(id: string): void;
  onCloseMany(ids: string[]): void;
  onDrag(id: string | null): void; // a tab picked up, or let go
  icon?: LucideIcon; // the playful theme's mascot, before each label
};

export function MagnetTabs({ tabs, activeId, onSelect, onClose, onCloseMany, onDrag, icon: Icon }: Props) {
  const [hovered, setHovered] = useState<string>();
  return (
    <ul className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((t, i) => {
        const isActive = t.id === activeId;
        const ids = tabs.map((x) => x.id);
        const many: [string, string[]][] = [
          ['Close others', ids.filter((x) => x !== t.id)],
          ['Close to the right', ids.slice(i + 1)],
          ['Close to the left', ids.slice(0, i)],
          ['Close all', ids],
        ];
        return (
          <ContextMenu key={t.id}>
            <ContextMenuTrigger
              render={
                <li
                  tabIndex={0}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', t.label);
                    onDrag(t.id);
                  }}
                  onDragEnd={() => onDrag(null)}
                  onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && onSelect(t.id)}
                  onMouseEnter={() => setHovered(t.id)}
                  onMouseLeave={() => setHovered(undefined)}
                  onClick={() => onSelect(t.id)}
                  onAuxClick={(e) => e.button === 1 && onClose(t.id)}
                  className="group relative shrink-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  style={{ '--wails-draggable': 'no-drag' } as React.CSSProperties}
                />
              }
            >
            <div
              className={`relative z-10 flex h-9 max-w-48 items-center gap-1 px-3 text-xs transition-opacity ${
                isActive ? 'opacity-100' : 'opacity-50 hover:opacity-100'
              } ${t.closed ? 'italic' : ''}`}
            >
              {t.activity && <span className={`size-1.5 shrink-0 rounded-full ${t.activity === 'bell' ? 'bg-amber-400' : 'bg-brand'}`} title={t.activity === 'bell' ? 'bell' : 'new output'} />}
              {Icon && <Icon className="size-3.5 shrink-0 text-brand" />}
              <span className="truncate">{t.label}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(t.id);
                }}
                className="invisible rounded p-0.5 hover:bg-foreground/10 group-hover:visible group-focus-within:visible"
                aria-label="Close tab"
              >
                <X className="size-3" />
              </button>
            </div>
            {isActive && (
              <motion.div
                layout
                layoutId="spean-tab-underline"
                transition={{ duration: 0.2, type: 'spring', bounce: 0.2 }}
                className="brand-grad absolute bottom-0 left-0 h-0.5 w-full rounded-sm"
              />
            )}
            {(hovered === t.id || (hovered === undefined && isActive)) && (
              <motion.div
                layout
                layoutId="spean-tab-highlight"
                transition={{ duration: 0.2, type: 'spring', bounce: 0 }}
                className="absolute inset-0 rounded-sm bg-foreground/5"
              />
            )}
            </ContextMenuTrigger>
            <ContextMenuContent className="text-xs">
              <ContextMenuItem onClick={() => onClose(t.id)}>Close</ContextMenuItem>
              <ContextMenuSeparator />
              {many.map(([label, targets]) => (
                <ContextMenuItem key={label} disabled={!targets.length} onClick={() => onCloseMany(targets)}>
                  {label}
                </ContextMenuItem>
              ))}
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </ul>
  );
}
