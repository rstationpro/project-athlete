import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App';
import { DataProvider } from '../../src/app/context';
import { repository } from '../../src/db/repository';
import { pwaState } from '../mocks/pwa-register-react';

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-14T17:00:00Z')); // Monday in America/New_York
  await repository.initialize();
});
beforeEach(() => {
  window.location.hash = '';
});
afterEach(() => cleanup());

const renderApp = () =>
  render(
    <DataProvider>
      <App />
    </DataProvider>,
  );

const goTo = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
};

describe('app shell', () => {
  it("renders today's real plan with an empty, honest starting state", async () => {
    renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' })).toBeInTheDocument();
    expect(screen.getAllByText('全身力量与核心').length).toBeGreaterThan(0);
    expect(screen.getByText('3 个任务 · 17 个动作')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /开始训练/ })).toBeEnabled();
    expect(screen.getByText('累计经验').previousElementSibling).toHaveTextContent('0XP');
  });

  it('offers all five tabs in both navigations and marks the current one', async () => {
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    for (const label of ['侧边导航', '底部导航']) {
      const nav = screen.getByRole('navigation', { name: label });
      expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['今日', '计划', '数据', '成就', '我的']);
      expect(within(nav).getByRole('link', { name: '今日' })).toHaveAttribute('aria-current', 'page');
    }
  });

  it('routes every tab to its page', async () => {
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    for (const [hash, heading, link] of [['#/plan', '训练计划', '计划'], ['#/achievements', '成就', '成就'], ['#/me', '我的', '我的']]) {
      await goTo(hash);
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(within(screen.getByRole('navigation', { name: '底部导航' })).getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page');
    }
    expect(screen.queryByText('此页面正在开发中')).not.toBeInTheDocument();
  });

  it('opens each tab at the top instead of keeping the previous page scroll offset', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    scrollTo.mockClear();
    await goTo('#/achievements');
    await screen.findByRole('heading', { level: 1, name: '成就' });
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockRestore();
  });

  it('routes 数据 to the data page', async () => {
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    await goTo('#/data');
    expect(await screen.findByRole('heading', { level: 1, name: '数据' })).toBeInTheDocument();
    expect(screen.queryByText('此页面正在开发中')).not.toBeInTheDocument();
  });

  it('hides global navigation for an unknown workout and offers a way back', async () => {
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    await goTo('#/workout/missing-session');
    expect(await screen.findByRole('heading', { name: '找不到这次训练' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});

describe('app update prompt', () => {
  afterEach(() => {
    pwaState.needRefresh = false;
    pwaState.offlineReady = false;
  });

  it('says once when the app is cached for offline use, and the notice can be closed', async () => {
    pwaState.offlineReady = true;
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    expect(screen.getByText('已可离线使用：应用已保存到本机，断网也能打开和记录训练。')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '知道了' }));
    expect(screen.queryByText(/已可离线使用/)).not.toBeInTheDocument();
  });

  it('offers a waiting update, holds it back during a workout and can be dismissed', async () => {
    pwaState.needRefresh = true;
    pwaState.updates = 0;
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '今天，向前一步。' });
    expect(screen.getByText('新版本已就绪。更新会重新载入页面，本机数据不受影响。')).toBeInTheDocument();

    await goTo('#/workout/missing-session');
    expect(await screen.findByRole('button', { name: '返回今日' })).toBeInTheDocument();
    expect(screen.queryByText(/新版本已就绪/)).not.toBeInTheDocument();

    await goTo('#/today');
    fireEvent.click(await screen.findByRole('button', { name: '更新' }));
    expect(pwaState.updates).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: '稍后' }));
    expect(screen.queryByText(/新版本已就绪/)).not.toBeInTheDocument();
  });
});
