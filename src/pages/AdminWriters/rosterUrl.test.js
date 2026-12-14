import { readRosterView, rosterQuery } from './rosterUrl';

const read = (qs) => readRosterView(new URLSearchParams(qs));

describe('roster view in the address bar', () => {
  it('round-trips page, size, search and filters', () => {
    const view = { page: 6, pageSize: 50, search: 'greedo', needsFix: true, dataGap: true };
    expect(read(rosterQuery(view))).toEqual(view);
  });

  it('leaves the default view with a plain address', () => {
    expect(rosterQuery({ page: 1, pageSize: 20, search: '', needsFix: false, dataGap: false })).toBe('');
    expect(read('')).toEqual({ page: 1, pageSize: 20, search: '', needsFix: false, dataGap: false });
  });

  it('keeps the dashboard Fix links working', () => {
    expect(read('?fix=1').needsFix).toBe(true);
    expect(read('?needs_info=1').needsFix).toBe(true);
  });

  it('ignores malformed values', () => {
    expect(read('?page=-3&size=7').page).toBe(1);
    expect(read('?page=abc&size=7').pageSize).toBe(20);
  });
});
