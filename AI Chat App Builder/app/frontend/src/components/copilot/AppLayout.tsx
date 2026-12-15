import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Mic, SlidersHorizontal, UserRound, History } from 'lucide-react';
import { LOGO_URL } from '@/lib/copilot/brand';
import { settingsStore } from '@/lib/copilot/store';
import { activeModel, isConfigured } from '@/lib/copilot/llm';
import { PROVIDERS } from '@/lib/copilot/constants';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Copilot', icon: Mic },
  { to: '/setup', label: 'Interview setup', icon: UserRound },
  { to: '/settings', label: 'AI provider', icon: SlidersHorizontal },
  { to: '/history', label: 'History', icon: History },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const settings = settingsStore.useValue();
  const ready = isConfigured(settings);
  const providerName = PROVIDERS.find((p) => p.id === settings.provider)?.name ?? '';

  // After signing in from the phone, continue to the mirror view instead of the desktop layout.
  useEffect(() => {
    if (localStorage.getItem('copilot.mirrorPending') !== '1') return;
    localStorage.removeItem('copilot.mirrorPending');
    navigate('/mirror', { replace: true });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Copilot home" className="flex shrink-0 items-center rounded-full">
            <img src={LOGO_URL} alt="" className="h-9 w-9 object-contain" />
          </Link>
          <nav aria-label="Primary" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors duration-200',
                    isActive ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">{label}</span>
                    <span className="sr-only sm:hidden">{label}</span>
                    {isActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <Link
            to="/settings"
            className="hidden shrink-0 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium md:flex"
            title={ready ? 'Provider configured' : 'Provider not configured'}
          >
            <span className={cn('h-2 w-2 rounded-full', ready ? 'bg-emerald-600' : 'bg-muted-foreground')} aria-hidden />
            <span>{providerName}</span>
            <span className="font-mono text-muted-foreground">{activeModel(settings)}</span>
            <span className="sr-only">{ready ? '(ready)' : '(needs setup)'}</span>
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1280px] px-4 pb-16 pt-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
