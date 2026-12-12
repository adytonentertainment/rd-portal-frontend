/* eslint-env jest */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AdminAccounts from '../AdminAccounts';
import { listAdmins, addAdmin } from '../../../api/accounts';

jest.mock('react-helmet-async', () => ({ Helmet: () => null }));
jest.mock('react-router-dom', () => ({ Navigate: () => null }));
jest.mock('../../../components/Sidebar/Sidebar', () => () => null);
jest.mock('../../../utils/auth', () => ({ useIsAdmin: () => true }));
jest.mock('../../../api/accounts', () => ({
  listAdmins: jest.fn(),
  approveAdmin: jest.fn(),
  revokeAdmin: jest.fn(),
  addAdmin: jest.fn(),
}));

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  listAdmins.mockResolvedValue({ admins: [{ id: 1, email: 'kenny@rd.com', username: 'kenny', effective: true }] });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

const render = async () => act(async () => root.render(<AdminAccounts />));
const type = (value) =>
  act(() => {
    const input = container.querySelector('#add-admin-email');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const submit = () => act(async () => container.querySelector('form').requestSubmit());

it('adds an admin by email and says the invite was emailed', async () => {
  addAdmin.mockResolvedValue({ email: 'daniel@rd.com', outcome: 'invited', email_sent: true });
  await render();
  await type(' daniel@rd.com ');
  await submit();
  expect(addAdmin).toHaveBeenCalledWith('daniel@rd.com');
  expect(listAdmins).toHaveBeenCalledTimes(2); // list refreshed afterwards
  expect(container.textContent).toContain('daniel@rd.com was added as an admin.');
  expect(container.textContent).toContain('link to choose a password');
  expect(container.querySelector('#add-admin-email').value).toBe('');
});

it('shows the set-password link when the email could not be sent', async () => {
  addAdmin.mockResolvedValue({
    email: 'x@rd.com',
    outcome: 'invited',
    email_sent: false,
    email_error: 'The email could not be sent.',
    set_password_url: 'https://royalties.example/resetPassword?token=t&welcome=1',
  });
  await render();
  await type('x@rd.com');
  await submit();
  expect(container.textContent).toContain('The email was not sent');
  expect(container.querySelector('[aria-label="Set-password link"]').value).toContain('welcome=1');
});

it('shows the server reason when adding fails', async () => {
  addAdmin.mockRejectedValue(new Error('kenny@rd.com is already an admin.'));
  await render();
  await type('kenny@rd.com');
  await submit();
  expect(container.textContent).toContain('kenny@rd.com is already an admin.');
});
