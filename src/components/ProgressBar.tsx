import type { BudgetStatus } from '../domain/stats';

/**
 * Barra de progreso de presupuesto. El estado no depende solo del color: el porcentaje se muestra
 * siempre en texto y además cada estado tiene un patrón distinto.
 */
export function ProgressBar({
  ratio,
  status,
  label,
}: {
  ratio: number;
  status: BudgetStatus;
  label: string;
}) {
  const pct = Math.max(0, Math.min(ratio, 1)) * 100;
  return (
    <div
      className={`progress progress-${status}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuetext={label}
    >
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
