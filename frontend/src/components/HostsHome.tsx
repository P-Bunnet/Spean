import { useState } from 'react';
import { ArrowLeft, Folder, LayoutGrid, List, Pencil, Plus, Star, StickyNote, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';
import { ThemeDecor } from '@/components/ThemeDecor';
import { HostMenu, ago, dot, initials, matches, type HostActions } from '@/components/HostMenu';
import { useSettings } from '@/lib/settings';
import { MOD } from '@/lib/keys';
import { Reorder } from '../../wailsjs/go/main/App';
import { osMark } from '@/lib/osIcons';
import type { config } from '../../wailsjs/go/models';

type Props = HostActions & {
  hosts: config.Entry[];
  onLocal?(): void;
  clusters: Record<string, boolean>; // group → is swarm
  onCluster(group: string): void;
  onMulti(aliases: string[]): void;
};
type Sort = 'default' | 'recent' | 'name';

const load = (k: string, d: string) => {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
};
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }); // "Node 2" before "Node 10"

/** The start page once there are hosts: find one, narrow by group, connect. */
export function HostsHome({ hosts, onLocal, clusters, onCluster, onMulti, ...a }: Props) {
  const theme = useSettings()?.theme;
  const [query, setQuery] = useState('');
  const [drag, setDrag] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [grid, setGrid] = useState(() => load('spean.home.view', 'grid') === 'grid');
  const [sort, setSort] = useState<Sort>(() => load('spean.home.sort', 'default') as Sort);

  const groups = new Map<string, number>();
  for (const h of hosts) if (h.group) groups.set(h.group, (groups.get(h.group) ?? 0) + 1);
  const inGroup = group && groups.has(group) ? group : null; // the group may have been renamed away

  const q = query.trim().toLowerCase();
  const shown = hosts.filter((h) => (!inGroup || h.group === inGroup) && (!q || matches(h, q)));
  if (sort === 'name') shown.sort((x, y) => byName.compare(x.alias, y.alias));
  if (sort === 'recent') shown.sort((x, y) => (y.lastConnect ?? 0) - (x.lastConnect ?? 0));
  const target = q.includes('@') || !shown.length ? query.trim() : shown[0].alias; // a typed user@host wins

  // Drag to reorder saved hosts, within one group and only while showing the saved order.
  async function dropOn(to: config.Entry) {
    const from = hosts.find((h) => h.alias === drag);
    setDrag(null);
    if (!from || from.alias === to.alias || from.group !== to.group) return;
    const order = hosts.filter((h) => h.group === to.group && h.saved && h.alias !== from.alias).map((h) => h.alias);
    const at = order.indexOf(to.alias);
    if (at < 0) return;
    order.splice(at, 0, from.alias);
    await Reorder(order);
    a.onRefresh();
  }

  const address = (h: config.Entry) => (h.hostName ? `${h.user ? `${h.user}@` : ''}${h.hostName}` : (h.user ?? ''));

  return (
    <div className="absolute inset-0 isolate flex flex-col bg-background">
      <ThemeDecor theme={theme} where="empty" />
      <div className="relative z-10 flex flex-wrap items-center gap-2 px-5 pt-4 pb-3">
        <form
          className="flex min-w-64 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!target) return;
            a.onConnect(target);
            setQuery('');
          }}
        >
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
            placeholder="Find a host, or type user@hostname"
            aria-label="Find a host, or type user@hostname"
            spellCheck={false}
            className="h-9"
          />
          <Button type="submit" size="lg" disabled={!target} className="brand-grad text-brand-fg">
            Connect
          </Button>
        </form>
        <Button size="lg" variant="outline" onClick={() => a.onEdit(null)}>
          <Plus /> New host
        </Button>
        {onLocal && (
          <Button size="lg" variant="ghost" onClick={onLocal}>
            <Terminal /> Local terminal
          </Button>
        )}
      </div>

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-5 pb-6 [scrollbar-color:var(--muted)_transparent]">
        {!inGroup && !q && groups.size > 0 && (
          <>
            <h2 className="pt-1 pb-2 text-xs font-medium">Groups</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2 pb-4">
              {[...groups].map(([name, n]) => (
                <ContextMenu key={name}>
                  <ContextMenuTrigger render={<li />}>
                  <button type="button" onClick={() => setGroup(name)} className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-left ring-1 ring-foreground/10 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="brand-grad flex size-9 shrink-0 items-center justify-center rounded-lg text-brand-fg">
                      <Folder className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{name}</span>
                      <span className="block text-[11px] text-muted-foreground">{n === 1 ? '1 host' : `${n} hosts`}{clusters[name] ? ' · swarm' : ''}</span>
                    </span>
                  </button>
                  </ContextMenuTrigger>
                  <ContextMenuContent className="text-xs">
                    <ContextMenuItem onClick={() => onMulti(hosts.filter((h) => h.group === name).map((h) => h.alias))}>Run command on all…</ContextMenuItem>
                    <ContextMenuItem onClick={() => onCluster(name)}>{clusters[name] ? 'Cluster nodes…' : 'Mark as Swarm cluster…'}</ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              ))}
            </ul>
          </>
        )}

        <div className="flex items-center gap-2 pt-1 pb-2">
          {inGroup && (
            <Button size="icon-xs" variant="ghost" title="All hosts" aria-label="All hosts" onClick={() => setGroup(null)}>
              <ArrowLeft />
            </Button>
          )}
          <h2 className="truncate text-xs font-medium">
            {inGroup ?? (q ? 'Matches' : 'Hosts')} <span className="font-normal text-muted-foreground">{shown.length}</span>
          </h2>
          <select
            aria-label="Sort hosts"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as Sort);
              save('spean.home.sort', e.target.value);
            }}
            className="ml-auto h-6 rounded-md bg-popover px-1 text-xs text-muted-foreground ring-1 ring-foreground/10"
          >
            <option value="default">Saved order</option>
            <option value="recent">Recently used</option>
            <option value="name">Name</option>
          </select>
          <Button
            size="icon-xs"
            variant="ghost"
            title={grid ? 'List view' : 'Grid view'}
            aria-label={grid ? 'List view' : 'Grid view'}
            onClick={() => {
              setGrid(!grid);
              save('spean.home.view', grid ? 'list' : 'grid');
            }}
          >
            {grid ? <List /> : <LayoutGrid />}
          </Button>
        </div>

        {!shown.length && <p className="text-xs text-muted-foreground">No host matches. Press Enter to connect to “{query.trim()}”.</p>}
        <ul className={grid ? 'grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2' : 'flex flex-col gap-px'}>
          {shown.map((h, i) => {
            const st = a.status[h.alias];
            const mark = osMark(h.os);
            const next = !!q && i === 0 && target === h.alias; // what Enter will open
            return (
              <ContextMenu key={h.alias}>
                <ContextMenuTrigger
                  render={
                    <li
                      className={`group relative min-w-0 ${drag === h.alias ? 'opacity-40' : ''}`}
                      draggable={h.saved && sort === 'default' && !q}
                      onDragStart={() => setDrag(h.alias)}
                      onDragOver={(e) => drag && e.preventDefault()}
                      onDrop={() => dropOn(h)}
                      onDragEnd={() => setDrag(null)}
                    />
                  }
                >
                  <button
                    type="button"
                    onClick={() => a.onConnect(h.alias)}
                    className={`flex w-full items-center gap-3 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ${
                      grid ? 'rounded-xl bg-card p-3 ring-1' : 'rounded-md py-1.5 pr-9 pl-2'
                    } ${next ? 'bg-accent ring-2 ring-ring' : 'ring-foreground/10'}`}
                  >
                    <span
                      className={`relative flex shrink-0 items-center justify-center rounded-lg bg-muted text-[11px] font-medium ${grid ? 'size-9' : 'size-7'}`}
                      style={{ background: mark?.color, boxShadow: h.color ? `0 0 0 2px ${h.color}` : undefined }}
                      title={mark ? h.os : undefined}
                    >
                      {mark ? (
                        <svg viewBox="0 0 24 24" role="img" aria-label={h.os} className={`${grid ? 'size-5' : 'size-4'} ${h.os === 'linux' ? 'fill-black' : 'fill-white'}`}>
                          <path d={mark.path} />
                        </svg>
                      ) : (
                        initials(h.alias)
                      )}
                      {st && <span className={`absolute -right-0.5 -bottom-0.5 size-2 rounded-full ${dot[st]}`} />}
                    </span>
                    <span className={`min-w-0 flex-1 ${grid ? '' : 'grid grid-cols-[2fr_2fr_1fr] items-center gap-3'}`}>
                      <span className="flex min-w-0 items-center gap-1 text-sm">
                        {h.starred && <Star className="size-3 shrink-0 fill-amber-400 text-amber-400" />}
                        <span className="truncate">{h.alias}</span>
                        {h.hasNotes && <StickyNote className="size-3 shrink-0 text-muted-foreground" />}
                        {a.docker[h.alias] && <span className="rounded bg-sky-500/20 px-1 text-[9px]">docker</span>}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">{address(h) || 'from ssh config'}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {[st, grid || inGroup ? '' : h.group, h.lastConnect ? `${ago(h.lastConnect)} ago` : '', ...(h.tags ?? [])].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                  {h.saved && (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      title={`Edit ${h.alias}`}
                      aria-label={`Edit ${h.alias}`}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 bg-popover opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      onClick={() => a.onEdit(h.alias)}
                    >
                      <Pencil />
                    </Button>
                  )}
                </ContextMenuTrigger>
                <HostMenu h={h} a={a} />
              </ContextMenu>
            );
          })}
        </ul>
        <p className="pt-4 text-[11px] text-muted-foreground">
          {MOD}K commands · {MOD}⇧F files · {MOD}⇧D docker · {MOD}B menu · {MOD}, settings
        </p>
      </div>
    </div>
  );
}
