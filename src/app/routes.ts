// Hash routes keep deep links working on GitHub Pages without server rewrites.
export type Tab = 'today' | 'plan' | 'data' | 'achievements' | 'me';
export type Route = { kind: 'tab'; tab: Tab } | { kind: 'workout'; id: string };

export const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'today', label: '今日' },
  { id: 'plan', label: '计划' },
  { id: 'data', label: '数据' },
  { id: 'achievements', label: '成就' },
  { id: 'me', label: '我的' },
];

const TAB_IDS = new Set<string>(TABS.map((tab) => tab.id));
export const HOME: Route = { kind: 'tab', tab: 'today' };

/** Parses "#/plan" or "#/workout/<id>"; anything unknown falls back to 今日. */
export function parseRoute(hash: string): Route {
  const [first, second, ...rest] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (first === 'workout' && second && rest.length === 0) return { kind: 'workout', id: decodeURIComponent(second) };
  if (first && TAB_IDS.has(first) && !second) return { kind: 'tab', tab: first as Tab };
  return HOME;
}

export function routeHash(route: Route): string {
  return route.kind === 'workout' ? `#/workout/${encodeURIComponent(route.id)}` : `#/${route.tab}`;
}
