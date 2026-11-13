import {
  CalendarSync,
  ChartPie,
  ChartBar,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { t } from '../app/config';
import { href, navigate, ROUTES } from '../app/router';
import type { MessageKey } from '../i18n';

const TABS: { path: string; label: MessageKey; Icon: LucideIcon }[] = [
  { path: ROUTES.home, label: 'nav.home', Icon: ChartPie },
  { path: ROUTES.details, label: 'nav.details', Icon: ChartBar },
  { path: ROUTES.budget, label: 'nav.budget', Icon: Target },
  { path: ROUTES.recurring, label: 'nav.recurring', Icon: CalendarSync },
  { path: ROUTES.investments, label: 'nav.investments', Icon: TrendingUp },
];

export function BottomNav({ path }: { path: string }) {
  return (
    <nav className="bottom-nav" aria-label={t('nav.main')}>
      {TABS.map(({ path: p, label, Icon }) => {
        const active = p === path || (p !== ROUTES.home && path.startsWith(`${p}/`));
        return (
          <a
            key={p}
            href={href(p)}
            className={`tab${active ? ' active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate(p);
            }}
          >
            <Icon aria-hidden strokeWidth={active ? 2.4 : 2} />
            <span>{t(label)}</span>
          </a>
        );
      })}
    </nav>
  );
}
