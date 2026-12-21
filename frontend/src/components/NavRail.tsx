import { BookOpenCheck, FileKey, KeyRound, ListChecks, Server, Settings2, Terminal, type LucideIcon } from 'lucide-react';
import { ThemeDecor } from '@/components/ThemeDecor';
import { useSettings } from '@/lib/settings';

type Props = {
  mode: 'full' | 'icons'; // ⌘B cycles full → icons → hidden (hidden = not rendered)
  topPad: number; // px reserved for macOS traffic lights
  onTitleDoubleClick(e: React.MouseEvent): void;
  onHostsPage: boolean;
  onHosts(): void;
  onKeys(): void;
  onRunbooks(): void;
  onMulti(): void;
  onKnownHosts(): void;
  onSettings(): void;
  onLocal?(): void; // undefined on Windows (no local PTY yet)
};

/** The app menu. Servers themselves live on the Hosts page. */
export function NavRail({ mode, topPad, onTitleDoubleClick, onHostsPage, onHosts, onKeys, onRunbooks, onMulti, onKnownHosts, onSettings, onLocal }: Props) {
  const theme = useSettings()?.theme;
  const full = mode === 'full';
  const item = (label: string, Icon: LucideIcon, onClick: () => void, current = false) => (
    <li>
      <button
        type="button"
        onClick={onClick}
        title={full ? undefined : label}
        aria-label={label}
        aria-current={current ? 'page' : undefined}
        className={`flex h-9 items-center gap-2.5 rounded-lg text-[13px] hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${full ? 'w-full px-2.5' : 'w-9 justify-center'} ${current ? 'bg-accent font-medium' : 'text-muted-foreground'}`}
      >
        <Icon className={`size-4 shrink-0 ${current ? 'text-brand' : ''}`} />
        {full && <span className="truncate">{label}</span>}
      </button>
    </li>
  );
  return (
    <nav
      aria-label="Main"
      onDoubleClick={onTitleDoubleClick}
      className={`relative isolate flex shrink-0 flex-col overflow-hidden bg-sidebar ring-1 ring-foreground/10 ${full ? 'w-44' : 'w-12'}`}
      style={{ paddingTop: topPad, '--wails-draggable': 'drag' } as React.CSSProperties}
    >
      <ThemeDecor theme={theme} where="side" />
      <ul className={`flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto py-2 ${full ? 'px-2' : 'items-center'}`} style={{ '--wails-draggable': 'no-drag' } as React.CSSProperties}>
        {item('Hosts', Server, onHosts, onHostsPage)}
        {item('Keys', KeyRound, onKeys)}
        {item('Runbooks', BookOpenCheck, onRunbooks)}
        {item('Run on many', ListChecks, onMulti)}
        {item('Known hosts', FileKey, onKnownHosts)}
        {onLocal && item('Local terminal', Terminal, onLocal)}
      </ul>
      <ul className={`flex flex-col pb-2 ${full ? 'px-2' : 'items-center'}`} style={{ '--wails-draggable': 'no-drag' } as React.CSSProperties}>
        {item('Settings', Settings2, onSettings)}
      </ul>
    </nav>
  );
}
