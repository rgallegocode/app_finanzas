import { useState } from 'react';
import { t } from './app/config';
import { usePath, ROUTES } from './app/router';
import { useSession } from './app/session';
import { BottomNav } from './components/BottomNav';
import { currentMonth } from './lib/dates';
import { Budget } from './screens/Budget';
import { ExpenseForm } from './screens/ExpenseForm';
import { Home } from './screens/Home';
import { HoldingDetail, Investments } from './screens/Investments';
import { Privacy } from './screens/Privacy';
import { Recurring } from './screens/Recurring';
import { Settings } from './screens/Settings';
import { Welcome } from './screens/Welcome';

export function App() {
  const path = usePath();
  const { mode, signOut } = useSession();
  const [month, setMonth] = useState(currentMonth);

  if (path === ROUTES.privacy) return <Privacy />;
  if (!mode) return <Welcome />;

  const editMatch = /^\/gasto\/(.+)$/.exec(path);
  const holdingMatch = /^\/inversiones\/(.+)$/.exec(path);
  let screen;
  let nav = true;
  if (path === ROUTES.add || editMatch) {
    screen = (
      <ExpenseForm
        key={editMatch?.[1] ?? 'new'}
        id={editMatch ? decodeURIComponent(editMatch[1]!) : null}
      />
    );
    nav = false;
  } else if (path === ROUTES.budget) screen = <Budget month={month} setMonth={setMonth} />;
  else if (path === ROUTES.recurring) screen = <Recurring />;
  else if (path === ROUTES.investments) screen = <Investments />;
  else if (holdingMatch) {
    const holdingId = decodeURIComponent(holdingMatch[1]!);
    screen = <HoldingDetail key={holdingId} id={holdingId} />;
    nav = false;
  } else if (path === ROUTES.settings) {
    screen = <Settings />;
    nav = false;
  } else screen = <Home month={month} setMonth={setMonth} />;

  return (
    <div className={`app${nav ? ' with-nav' : ''}${mode === 'demo' ? ' with-banner' : ''}`}>
      <a className="skip-link" href="#main">
        {t('common.skip')}
      </a>
      {mode === 'demo' && (
        <div className="demo-banner" role="note">
          <span>{t('demo.banner')}</span>
          <button type="button" className="link-btn" onClick={signOut}>
            {t('demo.exit')}
          </button>
        </div>
      )}
      {screen}
      {nav && <BottomNav path={path} />}
    </div>
  );
}
