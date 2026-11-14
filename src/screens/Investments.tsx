import { Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type PointerEvent } from 'react';
import { currencySymbol, fmt, settings, t } from '../app/config';
import { useHoldings, useInvestmentOps, usePrices } from '../app/data';
import { navigate, ROUTES } from '../app/router';
import { useDb } from '../app/session';
import { useToast } from '../app/toast';
import { MoneyInput } from '../components/MoneyInput';
import { Sheet } from '../components/Sheet';
import { TopBar } from '../components/TopBar';
import { CATEGORY_COLORS } from '../data/defaults';
import { refreshPrices } from '../data/prices';
import {
  deleteHolding,
  deleteInvestmentOp,
  restoreInvestmentOp,
  saveHolding,
  saveInvestmentOp,
} from '../data/repo';
import {
  isStale,
  portfolioSummary,
  position,
  UNIT_SCALE,
  type Position,
} from '../domain/investments';
import {
  averageMonthlyContribution,
  projectionSeries,
  type ProjectionPoint,
} from '../domain/projection';
import type { Holding, InvestmentOp, InvestmentOpType } from '../domain/types';
import { todayISO } from '../lib/dates';
import { centsToInput, parseAmount, parseUnits, unitsToInput } from '../lib/money';
import type { PricesFile } from '../lib/prices';

const gainClass = (cents: number | null) =>
  cents === null || cents === 0 ? 'muted' : cents > 0 ? 'status-ok' : 'status-over';

function HoldingIcon({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <span className="cat-icon" style={{ background: color, width: size, height: size }} aria-hidden>
      <TrendingUp size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  );
}

/** Posiciones calculadas con las operaciones y los últimos precios. */
function usePortfolio() {
  const holdings = useHoldings();
  const ops = useInvestmentOps();
  const prices = usePrices();
  const positions = useMemo(() => {
    const byHolding = new Map<string, InvestmentOp[]>();
    for (const o of ops ?? [])
      byHolding.set(o.holdingId, [...(byHolding.get(o.holdingId) ?? []), o]);
    return (holdings ?? []).map((h) =>
      position(h, byHolding.get(h.id) ?? [], prices?.quotes[h.isin]),
    );
  }, [holdings, ops, prices]);
  return { holdings, ops, prices, positions };
}

function PriceLine({ p, today }: { p: Position; today: string }) {
  if (p.price === null || p.priceDate === null) return <>{t('inv.noPrice')}</>;
  const text = t('inv.priceOn', { price: fmt.price(p.price), date: fmt.date(p.priceDate) });
  if (p.priceSource === 'lastOperation')
    return (
      <>
        {text} ({t('inv.lastOpPrice')})
      </>
    );
  if (isStale(p.priceDate, today))
    return (
      <span className="status-warning">{t('inv.stale', { date: fmt.date(p.priceDate) })}</span>
    );
  return <>{text}</>;
}

export function Investments() {
  const db = useDb();
  const toast = useToast();
  const { holdings, ops, prices, positions } = usePortfolio();
  const [adding, setAdding] = useState(false);
  const today = todayISO();

  useEffect(() => {
    void refreshPrices(db);
  }, [db]);

  const summary = portfolioSummary(positions, ops ?? [], today);

  return (
    <>
      <TopBar title={t('inv.title')} />
      <main className="screen" id="main">
        {holdings && holdings.length === 0 ? (
          <p className="empty">{t('inv.empty')}</p>
        ) : (
          <section className="card summary" aria-label={t('inv.value')}>
            <p className="summary-label">{t('inv.value')}</p>
            <p className="summary-total amount">{fmt.money(summary.value)}</p>
            <p className={`summary-remaining amount ${gainClass(summary.gain)}`}>
              {t('inv.gain', {
                amount: fmt.signedMoney(summary.gain),
                percent: fmt.signedPercent(summary.gainRatio ?? 0),
              })}
            </p>
            <p className="hint">
              {t('inv.costBasis', { amount: fmt.money(summary.costBasis) })}
              {summary.dayChange !== null && (
                <>
                  {' · '}
                  <span className={gainClass(summary.dayChange)}>
                    {t('inv.dayChange', { amount: fmt.signedMoney(summary.dayChange) })}
                  </span>
                </>
              )}
            </p>
            {summary.annualReturn !== null && (
              <p className="hint">
                {t('inv.annualReturn', { percent: fmt.signedPercent(summary.annualReturn) })}
              </p>
            )}
            {summary.realized !== 0 && (
              <p className="hint">
                {t('inv.realized', { amount: fmt.signedMoney(summary.realized) })}
              </p>
            )}
          </section>
        )}

        <ul className="recurring-list">
          {positions.map((p) => (
            <li key={p.holding.id} className="card recurring-item">
              <button
                type="button"
                className="recurring-main"
                onClick={() => navigate(ROUTES.holding(p.holding.id))}
              >
                <HoldingIcon color={p.holding.color} />
                <span className="expense-text">
                  <span className="expense-title wrap">{p.holding.name}</span>
                  <span className="expense-sub">
                    {t('inv.units', { units: fmt.units(p.units) })}
                  </span>
                  <span className="expense-sub">
                    <PriceLine p={p} today={today} />
                  </span>
                </span>
                <span className="amount-col">
                  <span className="amount">{p.value === null ? '—' : fmt.money(p.value)}</span>
                  {p.gainRatio !== null && (
                    <span className={`expense-sub amount ${gainClass(p.gain)}`}>
                      {fmt.signedPercent(p.gainRatio)}
                    </span>
                  )}
                  {summary.value > 0 && p.value !== null && (
                    <span className="expense-sub">
                      {t('inv.share', { percent: fmt.percent(p.value / summary.value) })}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {summary.value > 0 && <Projection value={summary.value} ops={ops ?? []} />}

        {prices?.generatedAt && (
          <p className="hint">
            {t('inv.pricesUpdated', { time: fmt.time(prices.generatedAt) })}.{' '}
            {t('inv.pricesSource')}
          </p>
        )}
      </main>
      <button
        type="button"
        className="fab"
        aria-label={t('inv.add')}
        onClick={() => setAdding(true)}
      >
        <Plus size={30} aria-hidden />
      </button>

      <Sheet title={t('inv.new')} open={adding} onClose={() => setAdding(false)}>
        <HoldingForm
          initial={null}
          prices={prices ?? null}
          nextColor={CATEGORY_COLORS[(holdings?.length ?? 0) % CATEGORY_COLORS.length]!}
          onDone={(h) => {
            setAdding(false);
            toast(t('inv.saved'));
            navigate(ROUTES.holding(h.id));
          }}
        />
      </Sheet>
    </>
  );
}

const DEFAULT_RATE = 0.08;
const MAX_RATE = 0.3;
const HORIZON = 30;
const MONTHLY_KEY = 'projection.monthly';
const RATE_KEY = 'projection.rate';

/** Un número guardado en este dispositivo (null si no hay o no se puede leer). */
function readStored(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

function writeStored(key: string, v: number | null) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(v));
  } catch {
    // Sin almacenamiento: la elección dura lo que dure la pantalla.
  }
}

const inYears = (years: number) =>
  t(years === 1 ? 'inv.projectionInOne' : 'inv.projectionIn', {
    years,
    date: new Date().getFullYear() + years,
  });

const formatRate = (rate: number) =>
  new Intl.NumberFormat(settings.locale, { style: 'percent', maximumFractionDigits: 2 }).format(
    rate,
  );

const compactMoney = (cents: number) =>
  new Intl.NumberFormat(settings.locale, {
    style: 'currency',
    currency: settings.currency,
    notation: 'compact',
    maximumFractionDigits: 0,
  }).format(cents / 100);

/** Campo de rentabilidad anual en %, que guarda al salir o con Intro. */
function RateInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const show = (v: number) =>
    (Math.round(v * 10000) / 100).toLocaleString(settings.locale, { maximumFractionDigits: 2 });
  const [text, setText] = useState(show(value));
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(show(value));
  }
  const commit = () => {
    const n = Number(text.trim().replace(',', '.'));
    if (text.trim() === '' || !Number.isFinite(n) || n < 0) {
      setText(show(value));
      return;
    }
    const next = Math.min(MAX_RATE, n / 100);
    setText(show(next));
    if (next !== value) onCommit(next);
  };
  return (
    <span className="money-input">
      <input
        id="projection-rate"
        inputMode="decimal"
        enterKeyHint="done"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <span aria-hidden>%</span>
    </span>
  );
}

/** Cuánto tendrías y cuánto habrías ganado cada año, con la aportación y la rentabilidad que elijas. */
function Projection({ value, ops }: { value: number; ops: InvestmentOp[] }) {
  const average = averageMonthlyContribution(ops, todayISO());
  const [custom, setCustom] = useState<number | null>(() => readStored(MONTHLY_KEY));
  const [rate, setRate] = useState<number>(() =>
    Math.min(MAX_RATE, readStored(RATE_KEY) ?? DEFAULT_RATE),
  );
  const [year, setYear] = useState(10);
  const monthly = custom ?? average;
  const series = projectionSeries(value, monthly, rate, HORIZON);
  const p = series[year]!;

  const changeMonthly = (v: number | null) => {
    const next = v === null || v === average ? null : v;
    setCustom(next);
    writeStored(MONTHLY_KEY, next);
  };
  const changeRate = (v: number) => {
    setRate(v);
    writeStored(RATE_KEY, v === DEFAULT_RATE ? null : v);
  };

  return (
    <section className="card" aria-labelledby="projection">
      <h2 id="projection" className="section-title">
        {t('inv.projection')}
      </h2>
      <div className="projection-input">
        <label htmlFor="projection-monthly">{t('inv.projectionMonthly')}</label>
        <MoneyInput
          id="projection-monthly"
          label={t('inv.projectionMonthly')}
          value={monthly}
          onCommit={changeMonthly}
        />
      </div>
      <p className="hint projection-source">
        {custom === null ? (
          t('inv.projectionAverage', { average: fmt.money(average) })
        ) : (
          <>
            {t('inv.projectionCustom', { average: fmt.money(average) })}{' '}
            <button type="button" className="link-btn" onClick={() => changeMonthly(null)}>
              {t('inv.projectionUseAverage')}
            </button>
          </>
        )}
      </p>
      <div className="projection-input">
        <label htmlFor="projection-rate">{t('inv.projectionRate')}</label>
        <RateInput value={rate} onCommit={changeRate} />
      </div>
      {rate !== DEFAULT_RATE && (
        <p className="hint projection-source">
          <button type="button" className="link-btn" onClick={() => changeRate(DEFAULT_RATE)}>
            {t('inv.projectionUseDefaultRate', { rate: formatRate(DEFAULT_RATE) })}
          </button>
        </p>
      )}

      <div className="projection-readout" aria-live="polite">
        <span className="projection-years">{inYears(year)}</span>
        <span className="projection-value amount">{fmt.moneyShort(p.value)}</span>
        <dl className="projection-stats">
          <div>
            <dt>{t('inv.projectionContributed')}</dt>
            <dd className="amount">{fmt.moneyShort(p.contributed)}</dd>
          </div>
          <div>
            <dt>{t('inv.projectionGain')}</dt>
            <dd className="amount status-ok">+{fmt.moneyShort(p.value - p.contributed)}</dd>
          </div>
          <div>
            <dt>{t('inv.projectionYearGain')}</dt>
            <dd className="amount status-ok">+{fmt.moneyShort(p.yearGain)}</dd>
          </div>
        </dl>
      </div>

      <ProjectionChart series={series} selected={year} onSelect={setYear} />

      <label className="projection-slider">
        <span className="sr-only">{t('inv.projectionYear')}</span>
        <input
          type="range"
          min={1}
          max={HORIZON}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          aria-valuetext={inYears(year)}
        />
      </label>
      <p className="hint">{t('inv.projectionHint', { rate: formatRate(rate) })}</p>
    </section>
  );
}

/** Paso «redondo» (1, 2, 5 × 10ⁿ) para las líneas del eje de importes. */
function niceStep(raw: number): number {
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
}

/** Valor estimado sobre lo aportado, con ejes; tocar o arrastrar elige el año. */
function ProjectionChart({
  series,
  selected,
  onSelect,
}: {
  series: ProjectionPoint[];
  selected: number;
  onSelect: (year: number) => void;
}) {
  const W = 340;
  const H = 200;
  const pad = { top: 14, right: 14, bottom: 24, left: 52 };
  const last = series[series.length - 1]!;
  const step = niceStep(Math.max(1, last.value, last.contributed) / 4);
  const max = Math.ceil(Math.max(1, last.value, last.contributed) / step) * step;
  const x = (year: number) => pad.left + (year / last.year) * (W - pad.left - pad.right);
  const y = (cents: number) => pad.top + (1 - cents / max) * (H - pad.top - pad.bottom);
  const line = (key: 'value' | 'contributed') =>
    series
      .map((p, i) => `${i ? 'L' : 'M'}${x(p.year).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join('');
  const base = y(0);
  const area = (key: 'value' | 'contributed') =>
    `${line(key)}L${x(last.year).toFixed(1)},${base}L${x(0).toFixed(1)},${base}Z`;
  const ticks = Array.from({ length: Math.round(max / step) }, (_, i) => (i + 1) * step);
  const p = series[selected]!;

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - box.left) / box.width) * W;
    const year = Math.round(((svgX - pad.left) / (W - pad.left - pad.right)) * last.year);
    onSelect(Math.min(last.year, Math.max(1, year)));
  };

  return (
    <figure className="projection-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t('inv.projectionChart', {
          years: last.year,
          value: fmt.moneyShort(last.value),
          contributed: fmt.moneyShort(last.contributed),
        })}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line className="pc-grid" x1={pad.left} x2={W - pad.right} y1={y(v)} y2={y(v)} />
            <text className="pc-label" x={pad.left - 6} y={y(v) + 4} textAnchor="end">
              {compactMoney(v)}
            </text>
          </g>
        ))}
        <line className="pc-axis" x1={pad.left} x2={W - pad.right} y1={base} y2={base} />
        <path className="pc-area-value" d={area('value')} />
        <path className="pc-area-contributed" d={area('contributed')} />
        <path className="pc-line-value" d={line('value')} />
        <path className="pc-line-contributed" d={line('contributed')} />
        <line className="pc-marker" x1={x(selected)} x2={x(selected)} y1={pad.top} y2={base} />
        <circle className="pc-dot-contributed" cx={x(selected)} cy={y(p.contributed)} r={3.5} />
        <circle className="pc-dot" cx={x(selected)} cy={y(p.value)} r={5} />
        {[0, 5, 10, 15, 20, 25, 30]
          .filter((yr) => yr <= last.year)
          .map((yr) => (
            <text
              key={yr}
              className="pc-label"
              x={x(yr)}
              y={H - 6}
              textAnchor={yr === last.year ? 'end' : 'middle'}
            >
              {yr === 0 ? t('inv.projectionToday') : t('inv.projectionYearShort', { years: yr })}
            </text>
          ))}
      </svg>
      <figcaption className="projection-legend">
        <span>
          <i className="swatch swatch-value" aria-hidden /> {t('inv.projectionLegendValue')}
        </span>
        <span>
          <i className="swatch swatch-contributed" aria-hidden />{' '}
          {t('inv.projectionLegendContributed')}
        </span>
        <span className="projection-tip">{t('inv.projectionTip')}</span>
      </figcaption>
    </figure>
  );
}

const OTHER = '__other__';
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}\d$/;

function HoldingForm({
  initial,
  prices,
  nextColor,
  onDone,
  onDelete,
}: {
  initial: Holding | null;
  prices: PricesFile | null;
  nextColor: string;
  onDone: (h: Holding) => void;
  onDelete?: (h: Holding) => void;
}) {
  const db = useDb();
  const catalog = Object.values(prices?.quotes ?? {}).sort((a, b) => a.name.localeCompare(b.name));
  const inCatalog = (isin: string) => catalog.some((q) => q.isin === isin);
  const [choice, setChoice] = useState(
    initial ? (inCatalog(initial.isin) ? initial.isin : OTHER) : (catalog[0]?.isin ?? OTHER),
  );
  const [isin, setIsin] = useState(initial?.isin ?? '');
  const [name, setName] = useState(initial?.name ?? '');
  const [error, setError] = useState<string | null>(null);

  const other = choice === OTHER;
  const typedIsin = isin.trim().toUpperCase();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const finalIsin = other ? typedIsin : choice;
    const quote = prices?.quotes[finalIsin];
    const finalName = other || initial ? name.trim() || quote?.name || '' : (quote?.name ?? '');
    if (!ISIN_RE.test(finalIsin)) return setError(t('inv.invalidIsin'));
    if (!finalName) return setError(t('inv.invalidName'));
    const saved = await saveHolding(db, {
      id: initial?.id,
      isin: finalIsin,
      name: finalName,
      color: initial?.color ?? nextColor,
    });
    onDone(saved);
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>{t('inv.product')}</span>
        <select
          value={choice}
          onChange={(e) => {
            setChoice(e.target.value);
            const q = prices?.quotes[e.target.value];
            if (initial && q) setName(q.name);
          }}
        >
          {catalog.map((q) => (
            <option key={q.isin} value={q.isin}>
              {q.name} ({q.isin})
            </option>
          ))}
          <option value={OTHER}>{t('inv.productOther')}</option>
        </select>
      </label>
      {other && (
        <>
          <label className="field">
            <span>{t('inv.isin')}</span>
            <input
              value={isin}
              onChange={(e) => setIsin(e.target.value)}
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              placeholder="IE000ZYRH0Q7"
            />
          </label>
          <p className="hint">
            {ISIN_RE.test(typedIsin) && !inCatalog(typedIsin)
              ? t('inv.noAutoPrice')
              : t('inv.isinHint')}
          </p>
        </>
      )}
      {(other || initial) && (
        <label className="field">
          <span>{t('inv.name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {initial && onDelete && (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(initial)}
          >
            <Trash2 size={18} aria-hidden /> {t('common.delete')}
          </button>
        )}
        <button type="submit" className="btn btn-primary grow">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}

export function HoldingDetail({ id }: { id: string }) {
  const db = useDb();
  const toast = useToast();
  const { holdings, ops, prices, positions } = usePortfolio();
  const [editingHolding, setEditingHolding] = useState(false);
  const [editingOp, setEditingOp] = useState<InvestmentOp | 'new' | null>(null);
  const today = todayISO();

  const p = positions.find((x) => x.holding.id === id);
  const holdingOps = (ops ?? [])
    .filter((o) => o.holdingId === id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  if (holdings && !p) {
    return (
      <>
        <TopBar title={t('inv.title')} showBack />
        <main className="screen" id="main">
          <p className="empty">{t('inv.notFound')}</p>
        </main>
      </>
    );
  }
  if (!p) return null;

  return (
    <>
      <TopBar title={p.holding.name} showBack />
      <main className="screen" id="main">
        <section className="card summary">
          <div className="budget-head">
            <HoldingIcon color={p.holding.color} size={32} />
            <span className="budget-name">{p.holding.isin}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={t('inv.editHolding')}
              onClick={() => setEditingHolding(true)}
            >
              <Pencil aria-hidden />
            </button>
          </div>
          <p className="summary-total amount">{p.value === null ? '—' : fmt.money(p.value)}</p>
          {p.gain !== null && (
            <p className={`summary-remaining amount ${gainClass(p.gain)}`}>
              {t('inv.gain', {
                amount: fmt.signedMoney(p.gain),
                percent: fmt.signedPercent(p.gainRatio ?? 0),
              })}
            </p>
          )}
          <p className="hint">
            {t('inv.units', { units: fmt.units(p.units) })} · <PriceLine p={p} today={today} />
          </p>
          <p className="hint">
            {t('inv.costBasis', { amount: fmt.money(p.costBasis) })}
            {p.dayChange !== null && p.units > 0 && (
              <>
                {' · '}
                <span className={gainClass(p.dayChange)}>
                  {t('inv.dayChange', { amount: fmt.signedMoney(p.dayChange) })}
                </span>
              </>
            )}
          </p>
          {p.realized !== 0 && (
            <p className="hint">{t('inv.realized', { amount: fmt.signedMoney(p.realized) })}</p>
          )}
        </section>

        <section aria-labelledby="ops">
          <h2 id="ops" className="section-title">
            {t('inv.ops')}
          </h2>
          {holdingOps.length === 0 && <p className="empty">{t('inv.opsEmpty')}</p>}
          <ul className="recurring-list">
            {holdingOps.map((o) => (
              <li key={o.id} className="card recurring-item">
                <button type="button" className="recurring-main" onClick={() => setEditingOp(o)}>
                  <span className="expense-text">
                    <span className="expense-title">
                      {o.type === 'buy' ? t('inv.buy') : t('inv.sell')} · {fmt.date(o.date)}
                    </span>
                    <span className="expense-sub">
                      {t('inv.opLine', {
                        units: fmt.units(o.units),
                        price:
                          o.units > 0 ? fmt.price(o.amount / 100 / (o.units / UNIT_SCALE)) : '—',
                      })}
                      {o.note ? ` · ${o.note}` : ''}
                    </span>
                  </span>
                  <span className={`amount ${o.type === 'sell' ? 'status-over' : ''}`}>
                    {o.type === 'sell' ? '−' : ''}
                    {fmt.money(o.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <button
        type="button"
        className="fab no-nav"
        aria-label={t('inv.addOp')}
        onClick={() => setEditingOp('new')}
      >
        <Plus size={30} aria-hidden />
      </button>

      <Sheet
        title={t('inv.editHolding')}
        open={editingHolding}
        onClose={() => setEditingHolding(false)}
      >
        <HoldingForm
          initial={p.holding}
          prices={prices ?? null}
          nextColor={p.holding.color}
          onDone={() => {
            setEditingHolding(false);
            toast(t('inv.saved'));
          }}
          onDelete={async (h) => {
            if (!window.confirm(t('inv.deleteConfirm', { name: h.name }))) return;
            await deleteHolding(db, h);
            setEditingHolding(false);
            navigate(ROUTES.investments, { replace: true });
            toast(t('inv.deleted'));
          }}
        />
      </Sheet>

      <Sheet
        title={editingOp === 'new' ? t('inv.newOp') : t('inv.editOp')}
        open={editingOp !== null}
        onClose={() => setEditingOp(null)}
      >
        {editingOp !== null && (
          <OpForm
            holdingId={id}
            initial={editingOp === 'new' ? null : editingOp}
            onDone={() => {
              setEditingOp(null);
              toast(t('inv.opSaved'));
            }}
            onDelete={async (o) => {
              await deleteInvestmentOp(db, o);
              setEditingOp(null);
              toast(t('inv.opDeleted'), {
                label: t('common.undo'),
                run: () => void restoreInvestmentOp(db, o),
              });
            }}
          />
        )}
      </Sheet>
    </>
  );
}

const OP_TYPES: InvestmentOpType[] = ['buy', 'sell'];

function OpForm({
  holdingId,
  initial,
  onDone,
  onDelete,
}: {
  holdingId: string;
  initial: InvestmentOp | null;
  onDone: () => void;
  onDelete: (o: InvestmentOp) => void;
}) {
  const db = useDb();
  const [type, setType] = useState<InvestmentOpType>(initial?.type ?? 'buy');
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [amount, setAmount] = useState(
    initial ? centsToInput(initial.amount, settings.locale) : '',
  );
  const [units, setUnits] = useState(initial ? unitsToInput(initial.units, settings.locale) : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = parseAmount(amount);
    const micro = parseUnits(units);
    if (!cents || cents <= 0) return setError(t('add.invalidAmount'));
    if (!micro || micro <= 0) return setError(t('inv.invalidUnits'));
    await saveInvestmentOp(db, {
      id: initial?.id,
      holdingId,
      date: date || todayISO(),
      type,
      amount: cents,
      units: micro,
      note: note.trim(),
    });
    onDone();
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset className="field">
        <legend>{t('inv.opType')}</legend>
        <div className="segmented">
          {OP_TYPES.map((k) => (
            <label key={k} className={type === k ? 'selected' : undefined}>
              <input
                type="radio"
                name="op-type"
                value={k}
                checked={type === k}
                onChange={() => setType(k)}
              />
              {k === 'buy' ? t('inv.buy') : t('inv.sell')}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="row-fields">
        <label className="field grow">
          <span>{t('inv.opAmount')}</span>
          <span className="money-input wide">
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
            <span aria-hidden>{currencySymbol}</span>
          </span>
        </label>
        <label className="field grow">
          <span>{t('inv.opUnits')}</span>
          <input
            inputMode="decimal"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            placeholder="0,000000"
          />
        </label>
      </div>
      <p className="hint">{t('inv.opUnitsHint')}</p>
      <label className="field">
        <span>{t('add.date')}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('add.note')}</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('add.notePlaceholder')}
          maxLength={80}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {initial && (
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(initial)}
          >
            <Trash2 size={18} aria-hidden /> {t('common.delete')}
          </button>
        )}
        <button type="submit" className="btn btn-primary grow">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}
