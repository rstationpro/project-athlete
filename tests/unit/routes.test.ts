import { describe, expect, it } from 'vitest';
import { HOME, parseRoute, routeHash, TABS } from '../../src/app/routes';

describe('hash routes', () => {
  it('exposes the five Chinese tabs in order', () => {
    expect(TABS.map((t) => t.label)).toEqual(['今日', '计划', '数据', '成就', '我的']);
  });

  it('parses tabs and workout deep links', () => {
    expect(parseRoute('#/plan')).toEqual({ kind: 'tab', tab: 'plan' });
    expect(parseRoute('#/achievements/')).toEqual({ kind: 'tab', tab: 'achievements' });
    expect(parseRoute('#/workout/abc-123')).toEqual({ kind: 'workout', id: 'abc-123' });
  });

  it('falls back to 今日 for empty or unknown hashes', () => {
    for (const hash of ['', '#', '#/', '#/nope', '#/plan/extra', '#/workout', '#/workout/a/b']) {
      expect(parseRoute(hash)).toEqual(HOME);
    }
  });

  it('round-trips every route, encoding ids', () => {
    for (const tab of TABS) expect(parseRoute(routeHash({ kind: 'tab', tab: tab.id }))).toEqual({ kind: 'tab', tab: tab.id });
    const odd = { kind: 'workout' as const, id: 'a b/c' };
    expect(routeHash(odd)).toBe('#/workout/a%20b%2Fc');
    expect(parseRoute(routeHash(odd))).toEqual(odd);
  });
});
