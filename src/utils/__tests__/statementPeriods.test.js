// The earnings page opens on the client's latest statement, and "Net payable"
// must describe exactly the statements the charts show (Dec 2026 client
// request: the all-periods total by default read as one statement's money).
import { periodQuarterSpan, latestPeriodSpan, earningsForRange } from '../statementPeriods';

const period = (label, payable, extra = {}) => ({
  period_code: `PUB${label}`,
  label,
  statements: 1,
  gross: payable,
  carried_forward_in: '0',
  recouped: '0',
  carried_forward_out: '0',
  before_tax: payable,
  payable,
  ...extra,
});

// The client in the request: three semiannual statements summing to 12,202.94.
const EARNINGS = {
  payable: '12202.94',
  gross: '12202.94',
  statements: 3,
  periods: [period('H2 2026', '4011.20'), period('H1 2026', '4321.74'), period('H2 2025', '3870.00')],
};

test('a statement period maps onto the quarters it covers', () => {
  expect(periodQuarterSpan('H2 2026')).toEqual({ from: '2026-Q3', to: '2026-Q4' });
  expect(periodQuarterSpan('H1 2026')).toEqual({ from: '2026-Q1', to: '2026-Q2' });
  expect(periodQuarterSpan('Q3 2025')).toEqual({ from: '2025-Q3', to: '2025-Q3' });
  expect(periodQuarterSpan('PUB26H2')).toBeNull();
});

test('the default range is the latest statement period', () => {
  expect(latestPeriodSpan(EARNINGS.periods)).toEqual({ from: '2026-Q3', to: '2026-Q4' });
  // a quarterly and a semiannual statement ending together: show both
  expect(latestPeriodSpan([period('Q4 2026', '1'), period('H2 2026', '1'), period('Q2 2026', '1')])).toEqual({
    from: '2026-Q3',
    to: '2026-Q4',
  });
  expect(latestPeriodSpan([])).toBeNull();
});

test('net payable on the default view is the latest statement only', () => {
  const latest = latestPeriodSpan(EARNINGS.periods);
  const r = earningsForRange(EARNINGS, latest.from, latest.to);
  expect(r.payable).toBe('4011.20');
  expect(r.gross).toBe('4011.20');
  expect(r.statements).toBe(1);
});

test('picking every period gives back the all-time total, to the cent', () => {
  const r = earningsForRange(EARNINGS, '2025-Q3', '2026-Q4');
  expect(r.payable).toBe('12202.94');
  expect(r.statements).toBe(3);
});

test('a reversed range and a carry-forward waterfall still add up', () => {
  const withCarry = {
    ...EARNINGS,
    periods: [
      period('H2 2026', '150.00', {
        gross: '120.00',
        carried_forward_in: '50.00',
        before_tax: '170.00',
      }),
    ],
  };
  const r = earningsForRange(withCarry, '2026-Q4', '2026-Q3');
  expect(r).toMatchObject({ gross: '120.00', carried_forward_in: '50.00', payable: '150.00', commission: '20.00' });
});

test('an older server without per-period figures keeps the all-time numbers', () => {
  const old = { payable: '99.00', statements: 2 };
  expect(earningsForRange(old, '2026-Q3', '2026-Q4')).toBe(old);
  expect(earningsForRange(EARNINGS, null, null)).toBe(EARNINGS);
});
