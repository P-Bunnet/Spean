import { ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu';
import { ImportHost, SaveHost, SavedHost, Star as StarHost } from '../../wailsjs/go/main/App';
import { ClipboardSetText } from '../../wailsjs/runtime/runtime';
import { config } from '../../wailsjs/go/models';

export type HostStatus = 'connected' | 'connecting' | 'error' | undefined;

/** What any list of hosts can do with one: see the Hosts page. */
export type HostActions = {
  status: Record<string, HostStatus>; // by alias, from tab state
  docker: Record<string, boolean>; // aliases with an active docker bridge
  onConnect(alias: string): void;
  onEdit(label: string | null): void; // null = new
  onRefresh(): void;
  onDelete(alias: string): void; // asks first
  onInstallKey(alias: string): void;
  onDocker(alias: string, what: 'host' | 'context'): void;
};

export const ago = (unix: number) => {
  if (!unix) return '';
  const m = Math.round((Date.now() / 1000 - unix) / 60);
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};
export const dot = { connected: 'bg-emerald-400', connecting: 'bg-amber-400 animate-pulse', error: 'bg-red-400' };

// first + last word, letters/digits only: "My NBC PROD" -> MP, "[Work] db" -> WD
export const initials = (a: string) => {
  const w = a.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!w.length) return a.slice(0, 2).toUpperCase();
  const last = w[w.length - 1];
  if (w.length > 1 && /^\d+$/.test(last)) return (w[0][0] + last.slice(-2)).toUpperCase(); // "Node 1" and "Node 10" differ
  return (w.length > 1 ? w[0][0] + last[0] : w[0].slice(0, 2)).toUpperCase();
};

export const matches = (h: config.Entry, q: string) => [h.alias, h.hostName ?? '', h.user ?? '', h.group ?? '', ...(h.tags ?? [])].some((s) => s.toLowerCase().includes(q));

async function duplicate(label: string, done: () => void) {
  const h = await SavedHost(label);
  if (!h) return;
  await SaveHost(new config.SavedHost({ ...h, label: `${h.label} copy`, starred: false, order: 0, lastConnect: 0 }));
  done();
}

/** Right-click menu of one host. */
export function HostMenu({ h, a }: { h: config.Entry; a: HostActions }) {
  return (
    <ContextMenuContent className="text-xs">
      <ContextMenuItem onClick={() => a.onConnect(h.alias)}>Connect in new tab</ContextMenuItem>
      <ContextMenuItem onClick={() => StarHost(h.alias, !h.starred).then(a.onRefresh)}>{h.starred ? 'Unstar' : 'Star'}</ContextMenuItem>
      {h.saved ? (
        <>
          <ContextMenuItem onClick={() => a.onEdit(h.alias)}>Edit</ContextMenuItem>
          <ContextMenuItem onClick={() => duplicate(h.alias, a.onRefresh)}>Duplicate</ContextMenuItem>
          <ContextMenuItem variant="destructive" onClick={() => a.onDelete(h.alias)}>
            Delete
          </ContextMenuItem>
        </>
      ) : (
        <ContextMenuItem onClick={() => ImportHost(h.alias).then(a.onRefresh)}>Import as saved host</ContextMenuItem>
      )}
      <ContextMenuSeparator />
      {/* config alias or saved label resolve the same way in Spean; plain ssh needs the alias */}
      <ContextMenuItem onClick={() => ClipboardSetText(`ssh ${h.alias}`)}>Copy ssh command</ContextMenuItem>
      <ContextMenuItem disabled={a.status[h.alias] !== 'connected'} onClick={() => a.onInstallKey(h.alias)}>
        Copy public key to this host…
      </ContextMenuItem>
      {a.docker[h.alias] && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => a.onDocker(h.alias, 'host')}>Copy DOCKER_HOST</ContextMenuItem>
          <ContextMenuItem onClick={() => a.onDocker(h.alias, 'context')}>Create docker context</ContextMenuItem>
        </>
      )}
    </ContextMenuContent>
  );
}
