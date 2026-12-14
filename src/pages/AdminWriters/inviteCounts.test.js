import { summarizeInvites } from './inviteCounts';

const row = (over) => ({ primary_email: 'a@x.com', status: 'active', ...over });

describe('summarizeInvites', () => {
  it('counts every contact that has not been invited, not one per client', () => {
    const s = summarizeInvites([
      row({ contact_invites: { active: 0, pending: 0, none: 3 } }),
      row({ contact_invites: { active: 0, pending: 0, none: 1 } }),
    ]);
    expect(s.willEmail).toBe(4);
    expect(s.clientsReached).toBe(2);
  });

  it('reaches the rest of the team when the primary already has access or a live link', () => {
    const s = summarizeInvites([
      row({ portal_status: 'active', contact_invites: { active: 1, pending: 0, none: 2 } }),
      row({ portal_status: 'invited', contact_invites: { active: 0, pending: 1, none: 1 } }),
    ]);
    expect(s.willEmail).toBe(3);
    expect(s.active).toBe(1);
    expect(s.pending).toBe(1);
  });

  it('re-sends pending invites only when asked', () => {
    const rows = [row({ contact_invites: { active: 0, pending: 2, none: 0 } })];
    expect(summarizeInvites(rows).willEmail).toBe(0);
    expect(summarizeInvites(rows).clientsReached).toBe(0);
    expect(summarizeInvites(rows, true).willEmail).toBe(2);
  });

  it('never emails house, publisher-owned, offboarded or address-less clients', () => {
    const s = summarizeInvites([
      row({ is_house_account: true, contact_invites: { active: 0, pending: 0, none: 1 } }),
      row({ publisher_owned: true, contact_invites: { active: 0, pending: 0, none: 1 } }),
      row({ status: 'offboarded', contact_invites: { active: 0, pending: 0, none: 1 } }),
      row({ primary_email: null }),
    ]);
    expect(s.willEmail).toBe(0);
    expect([s.house, s.publisherOwned, s.offboarded, s.noEmail]).toEqual([1, 1, 1, 1]);
  });

  it('falls back to one per client for rows without per-contact counts', () => {
    const s = summarizeInvites([
      row({ portal_status: 'none' }),
      row({ portal_status: 'invited' }),
      row({ portal_status: 'active' }),
    ]);
    expect(s.willEmail).toBe(1);
    expect(s.pending).toBe(1);
    expect(s.active).toBe(1);
  });
});
