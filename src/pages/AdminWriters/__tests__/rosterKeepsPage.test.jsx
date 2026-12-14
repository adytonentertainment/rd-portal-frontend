/* eslint-env jest */
// Reported Dec 2026: preview a client on page 6, come back, and the roster is
// on page 1 again. Coming back — browser Back or the client's "All clients"
// button — must land on the page (and filters) the admin left.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import AdminWriters from '../AdminWriters';
import { listWriters } from '../../../api/writersAdmin';

jest.mock('react-helmet-async', () => ({ Helmet: () => null }));
jest.mock('../../../components/Sidebar/Sidebar', () => () => null);
jest.mock('../../../utils/auth', () => ({ useIsAdmin: () => true }));
jest.mock('../../../config/featureFlags', () => ({ statementsLive: true }));
jest.mock('../../../api/clientImportAdmin', () => ({ uploadClientList: jest.fn(), applyClientImport: jest.fn() }));
jest.mock('../../../api/portal', () => ({ adminBulkInvite: jest.fn() }));
jest.mock('../../../api/writersAdmin', () => ({
  listWriters: jest.fn(),
  getWriter: jest.fn(),
  archiveWriter: jest.fn(),
  bulkRemoveWriters: jest.fn(),
  getRosterSummary: jest.fn(),
  downloadRosterXlsx: jest.fn(),
  assignUnmatchedToClient: jest.fn(),
}));

const TOTAL = 130;

// Stands in for the client page: the same "All clients" rule it uses, plus a
// browser Back.
const ClientStub = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const rosterQuery = typeof location.state?.rosterQuery === 'string' ? location.state.rosterQuery : '';
  return (
    <div>
      <span id="client-page">client</span>
      <button id="all-clients" onClick={() => navigate(`/admin/writers${rosterQuery}`)}>
        All clients
      </button>
      <button id="browser-back" onClick={() => navigate(-1)}>
        Back
      </button>
    </div>
  );
};

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  const { getRosterSummary } = jest.requireMock('../../../api/writersAdmin');
  getRosterSummary.mockResolvedValue(null);
  listWriters.mockImplementation(async ({ page, pageSize }) => ({
    total: TOTAL,
    page,
    page_size: pageSize,
    items: Array.from({ length: Math.min(pageSize, TOTAL - (page - 1) * pageSize) }, (_, i) => ({
      id: page * 1000 + i,
      canonical_name: `Client p${page} #${i}`,
      status: 'active',
      kind: 'client',
      expected_catalogs: [],
      contact_emails: [],
      portal_status: 'none',
    })),
  }));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

const render = (url) =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={['/admin', url]} initialIndex={1}>
        <Routes>
          <Route path="/admin/writers" element={<AdminWriters />} />
          <Route path="/admin/writers/:id" element={<ClientStub />} />
        </Routes>
      </MemoryRouter>
    )
  );
const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));
const pageInfo = () =>
  [...container.querySelectorAll('span')].map((s) => s.textContent).find((t) => /^Page \d+ of/.test(t));
const click = async (el) => {
  await act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await settle();
};
const button = (text) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
const firstClient = () => [...container.querySelectorAll('button')].find((b) => /^Client p/.test(b.textContent));
const goToPage6 = async () => {
  for (let i = 0; i < 5; i += 1) await click(button('Next'));
  expect(pageInfo()).toMatch(/^Page 6 of 7/);
};

it('browser Back from a client returns to the same roster page', async () => {
  await render('/admin/writers');
  await settle();
  await goToPage6();

  await click(firstClient());
  expect(container.querySelector('#client-page')).not.toBeNull();

  await click(container.querySelector('#browser-back'));
  expect(pageInfo()).toMatch(/^Page 6 of 7/);
  expect(listWriters).toHaveBeenLastCalledWith(expect.objectContaining({ page: 6 }));
});

it('"All clients" on the client page returns to the same roster page', async () => {
  await render('/admin/writers');
  await settle();
  await goToPage6();

  await click(firstClient());
  await click(container.querySelector('#all-clients'));
  expect(pageInfo()).toMatch(/^Page 6 of 7/);
});

it('opens straight onto a page named in the address, without snapping to page 1', async () => {
  await render('/admin/writers?page=4&size=20');
  await settle();
  // past the search debounce, which used to reset the page on every visit
  await act(async () => new Promise((r) => setTimeout(r, 400)));
  expect(pageInfo()).toMatch(/^Page 4 of 7/);
  expect(listWriters).not.toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
});

it('a page that no longer exists falls back to the last real one', async () => {
  await render('/admin/writers?page=40');
  await settle();
  await settle();
  expect(pageInfo()).toMatch(/^Page 7 of 7/);
});
