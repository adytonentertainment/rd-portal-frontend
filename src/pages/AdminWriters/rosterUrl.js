// The roster's view (page, page size, search, filters) lives in the address
// bar, not only in component state. Kept in state alone, opening a client and
// coming back — browser Back or the "All clients" button — rebuilt the roster
// from scratch on page 1, so someone working through page 6 lost their place
// every time (reported Dec 2026).

export const PAGE_SIZE_OPTIONS = [20, 50, 100];
export const DEFAULT_PAGE_SIZE = 20;

const positiveInt = (raw) => {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
};

// URLSearchParams -> the roster's view, ignoring anything malformed.
export const readRosterView = (params) => {
  const size = positiveInt(params.get('size'));
  return {
    page: positiveInt(params.get('page')) || 1,
    pageSize: PAGE_SIZE_OPTIONS.includes(size) ? size : DEFAULT_PAGE_SIZE,
    search: params.get('q') || '',
    // `needs_info=1` is the older spelling of the dashboard's Fix link.
    needsFix: params.get('fix') === '1' || params.get('needs_info') === '1',
    dataGap: params.get('gap') === '1',
  };
};

// The roster's view -> a query string ('' for the default view), defaults left
// out so the plain roster keeps its plain address.
export const rosterQuery = ({ page, pageSize, search, needsFix, dataGap }) => {
  const p = new URLSearchParams();
  if (search) p.set('q', search);
  if (needsFix) p.set('fix', '1');
  if (dataGap) p.set('gap', '1');
  if (pageSize && pageSize !== DEFAULT_PAGE_SIZE) p.set('size', String(pageSize));
  if (page && page > 1) p.set('page', String(page));
  const s = p.toString();
  return s ? `?${s}` : '';
};
