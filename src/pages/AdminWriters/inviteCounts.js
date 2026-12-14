// Who a bulk invite would email, counted per ADDRESS.
//
// Every contact on a client gets their own invite — the client and each
// manager, attorney or other address on file — so "Invite 40" has to mean 40
// emails, not 40 clients. The roster row's `contact_invites` comes from the
// same per-address rule the backend sends by:
//   active  — already has access to this client (never emailed in bulk)
//   pending — holds a live invite (emailed again only with resendPending)
//   none    — never invited, or every invite lapsed (emailed)

// Rows from a backend without `contact_invites` still count, one per client.
const countsFor = (w) => {
  if (w.contact_invites) return w.contact_invites;
  if (w.portal_status === 'active') return { active: 1, pending: 0, none: 0 };
  if (w.portal_status === 'invited') return { active: 0, pending: 1, none: 0 };
  return { active: 0, pending: 0, none: 1 };
};

// Mirrors the order the backend skips whole clients in.
export const clientSkip = (w) => {
  if (w.is_house_account) return 'house';
  if (w.publisher_owned) return 'publisherOwned';
  if (w.status === 'offboarded') return 'offboarded';
  if (!w.primary_email) return 'noEmail';
  return null;
};

export const summarizeInvites = (rows, resendPending = false) => {
  const out = {
    house: 0,
    publisherOwned: 0,
    offboarded: 0,
    noEmail: 0,
    // addresses
    toSend: 0,
    pending: 0,
    active: 0,
    // clients the send would reach at least one contact of
    clientsReached: 0,
    willEmail: 0,
  };
  rows.forEach((w) => {
    const skip = clientSkip(w);
    if (skip) {
      out[skip] += 1;
      return;
    }
    const c = countsFor(w);
    out.toSend += c.none || 0;
    out.pending += c.pending || 0;
    out.active += c.active || 0;
    const mails = (c.none || 0) + (resendPending ? c.pending || 0 : 0);
    if (mails > 0) out.clientsReached += 1;
    out.willEmail += mails;
  });
  return out;
};
