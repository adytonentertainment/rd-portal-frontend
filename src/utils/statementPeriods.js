// Statement periods ("H2 2026", "Q3 2025") on the earnings page's quarter
// picker.
//
// The page filters every transaction by ONE quarter key per statement period:
// the quarter its period ends in (the backend stamps each row with a date in
// the period's last month, so H2 2026 lands in 2026-Q4, H1 in Q2). Money
// totals must follow exactly the same rule, or the headline and the charts
// would disagree about which statements are "in" the selected range.

const QUARTER_KEY = (year, q) => `${year}-Q${q}`;

/** "H2 2026" → { from: '2026-Q3', to: '2026-Q4' }; "Q3 2025" → Q3..Q3; else null. */
export const periodQuarterSpan = (label) => {
  const text = String(label || '').trim();
  const half = text.match(/^H([12])\s+(\d{4})$/i);
  if (half) {
    const h = Number(half[1]);
    return { from: QUARTER_KEY(half[2], h * 2 - 1), to: QUARTER_KEY(half[2], h * 2) };
  }
  const quarter = text.match(/^Q([1-4])\s+(\d{4})$/i);
  if (quarter) {
    const key = QUARTER_KEY(quarter[2], quarter[1]);
    return { from: key, to: key };
  }
  return null;
};

/**
 * The quarter range covering the client's most recent statement period, or
 * null when no period is readable. When a semiannual and a quarterly
 * statement end in the same quarter (H2 2026 and Q4 2026), the wider span wins
 * so the default shows every statement of that latest round.
 */
export const latestPeriodSpan = (periods) => {
  let best = null;
  (periods || []).forEach((p) => {
    const span = periodQuarterSpan(p?.label);
    if (!span) return;
    if (!best || span.to > best.to || (span.to === best.to && span.from < best.from)) best = span;
  });
  return best;
};

const FIELDS = ['gross', 'carried_forward_in', 'recouped', 'carried_forward_out', 'before_tax', 'payable'];

/**
 * The /me/earnings waterfall restricted to statement periods inside the
 * selected quarter range. Without a range or a per-period breakdown (an older
 * server), the all-time figures are returned unchanged.
 */
export const earningsForRange = (earnings, from, to) => {
  if (!earnings) return earnings;
  const periods = Array.isArray(earnings.periods) ? earnings.periods : null;
  if (!from || !to || !periods || periods.length === 0) return earnings;
  const lo = from <= to ? from : to;
  const hi = from <= to ? to : from;
  const picked = periods.filter((p) => {
    const span = periodQuarterSpan(p.label);
    return span && span.to >= lo && span.to <= hi;
  });
  // Sum in cents: these are money strings, and float drift would show up as
  // a stray cent against the downloadable PDF.
  const cents = Object.fromEntries(FIELDS.map((f) => [f, 0]));
  let statements = 0;
  picked.forEach((p) => {
    FIELDS.forEach((f) => {
      cents[f] += Math.round(Number(p[f] || 0) * 100);
    });
    statements += Number(p.statements || 0);
  });
  const money = (c) => (c / 100).toFixed(2);
  return {
    ...Object.fromEntries(FIELDS.map((f) => [f, money(cents[f])])),
    commission: money(cents.before_tax - cents.payable),
    statements,
    periods: picked,
  };
};
