import { lazy, Suspense, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, CalendarDays, ChartColumn, Construction, House, Trophy, UserRound, type LucideIcon } from 'lucide-react';
import { Brand, useData } from './context';
import { HOME, routeHash, TABS, type Route, type Tab } from './routes';
import { useHashRoute } from './useHashRoute';
import { db } from '../db/database';
import { repository } from '../db/repository';
import { localDate } from '../domain/time';
import { Button } from '../components/ui';
import { Achievements } from '../features/achievements/Achievements';
import { Me } from '../features/settings/Me';
import { Today } from '../features/dashboard/Today';
import { Workout } from '../features/workout/Workout';

const TAB_ICONS: Record<Tab, LucideIcon> = {
  today: House,
  plan: CalendarDays,
  data: ChartColumn,
  achievements: Trophy,
  me: UserRound,
};

type PendingTab = Exclude<Tab, 'today' | 'achievements' | 'data' | 'me'>;
const PENDING: Record<PendingTab, { eyebrow: string; title: string; description: string }> = {
  plan: { eyebrow: 'THE PLAN', title: '训练计划', description: '计划查看、版本编辑、日期调整与训练周期管理正在开发中。' },
};

// Charts (Recharts) load only when the 数据 tab opens, keeping the daily screen light.
const Data = lazy(() => import('../features/data/Data').then((m) => ({ default: m.Data })));

function NavLinks({ active }: { active: Route }) {
  return (
    <>
      {TABS.map(({ id, label }) => {
        const Icon = TAB_ICONS[id];
        const current = active.kind === 'tab' && active.tab === id;
        return (
          <a key={id} className="nav-link" href={routeHash({ kind: 'tab', tab: id })} aria-current={current ? 'page' : undefined}>
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
          </a>
        );
      })}
    </>
  );
}

function PendingPage({ tab }: { tab: PendingTab }) {
  const page = PENDING[tab];
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{page.eyebrow}</p>
          <h1>{page.title}</h1>
        </div>
      </div>
      <div className="empty">
        <Construction size={32} aria-hidden="true" />
        <h3>此页面正在开发中</h3>
        <p>{page.description}</p>
      </div>
    </>
  );
}

/** Waits for the session to reach the shared live data so a just-started workout never flashes "not found". */
function WorkoutRoute({ id, onExit }: { id: string; onExit: () => void }) {
  const { sessions } = useData();
  const stored = useLiveQuery(async () => (await db.sessions.get(id)) ?? null, [id]);
  if (sessions.some((s) => s.id === id)) return <Workout id={id} onExit={onExit} />;
  if (stored === null) {
    return (
      <div className="route-message">
        <h1>找不到这次训练</h1>
        <p className="muted">它可能已在备份恢复时被替换。其他训练记录不受影响。</p>
        <Button onClick={onExit}>
          <ArrowLeft size={18} />
          返回今日
        </Button>
      </div>
    );
  }
  return <div className="route-message muted">正在打开训练…</div>;
}

export function App() {
  const { settings, run } = useData();
  const [route, navigate] = useHashRoute();
  const [date, setDate] = useState(() => localDate(new Date(), settings.timezone));

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
  }, [settings.reducedMotion]);

  // A device can sleep for days with a workout open; close abandoned clocks when the app returns.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void repository.closeStaleSessions().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  async function openWorkout(id: string, index?: number) {
    if (index !== undefined) await run(() => repository.navigate(id, index));
    navigate({ kind: 'workout', id });
  }

  // Focus mode hides global navigation.
  if (route.kind === 'workout') return <WorkoutRoute id={route.id} onExit={() => navigate(HOME)} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="侧边导航">
          <NavLinks active={route} />
        </nav>
        <p className="sidebar-note micro muted">数据仅保存在本机浏览器中</p>
      </aside>
      <main className={`app-main ${route.tab === 'today' ? 'has-action-bar' : ''}`}>
        {route.tab === 'today' ? (
          <Today date={date} setDate={setDate} openWorkout={(id, index) => void openWorkout(id, index)} />
        ) : route.tab === 'achievements' ? (
          <Achievements />
        ) : route.tab === 'me' ? (
          <Me />
        ) : route.tab === 'data' ? (
          <Suspense fallback={<p className="muted">正在载入数据…</p>}>
            <Data />
          </Suspense>
        ) : (
          <PendingPage tab={route.tab} />
        )}
      </main>
      <nav className="bottom-nav" aria-label="底部导航">
        <NavLinks active={route} />
      </nav>
    </div>
  );
}

export function StorageError({ error }: { error: unknown }) {
  return (
    <div className="boot">
      <Brand />
      <h1>无法打开本地训练数据库</h1>
      <p className="muted">请确认浏览器允许本地存储（IndexedDB），并且未处于限制存储的隐私模式。</p>
      <p className="micro muted">{error instanceof Error ? error.message : String(error)}</p>
    </div>
  );
}
