import { Helmet } from 'react-helmet-async';
import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { FaCheck, FaClock, FaUserShield, FaSyncAlt, FaBan, FaUserPlus } from 'react-icons/fa';
import Sidebar from '../../components/Sidebar/Sidebar';
import { useIsAdmin } from '../../utils/auth';
import { listAdmins, approveAdmin, revokeAdmin, addAdmin } from '../../api/accounts';
import { brand } from '../../config/brand';
import styles from './adminAccounts.module.css';

// Admin accounts: add an admin by email, approve self-registered admins (they
// land pending and the backend refuses every admin route for them), revoke.
const AdminAccounts = () => {
  const isAdmin = useIsAdmin();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await listAdmins(false);
      setAdmins(data.admins || []);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id, fn) => {
    setBusyId(id);
    setError(null);
    try {
      await fn(id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    const email = newEmail.trim();
    if (!email || adding) return;
    setAdding(true);
    setError(null);
    setAdded(null);
    try {
      const result = await addAdmin(email);
      setAdded(result);
      setNewEmail('');
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setAdding(false);
    }
  };

  if (!isAdmin) return <Navigate to="/earnings" replace />;

  const pending = admins.filter((a) => !a.effective);
  const active = admins.filter((a) => a.effective);

  return (
    <>
      <Helmet>
        <title>Admin accounts | {brand.publisherShort}</title>
      </Helmet>
      <div className="flex flex-col flex-nowrap h-full" style={{ position: 'relative' }}>
        <Sidebar />
        <main className={styles.shell}>
          <div className={styles.header}>
            <div>
              <h1 className={styles.title}>Admin accounts</h1>
              <p className={styles.sub}>
                Add an admin by email, or approve people who signed up as admins. {pending.length} awaiting approval ·{' '}
                {active.length} active.
              </p>
            </div>
            <button className={styles.refresh} onClick={load} type="button">
              <FaSyncAlt size={11} /> Refresh
            </button>
          </div>

          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <FaUserPlus size={12} /> Add an admin
            </div>
            <form className={styles.addForm} onSubmit={submitAdd}>
              <label className={styles.addLabel} htmlFor="add-admin-email">
                Email address
              </label>
              <input
                id="add-admin-email"
                className={styles.addInput}
                type="email"
                required
                placeholder="name@regaliasdigitales.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                disabled={adding}
              />
              <button className={styles.approve} disabled={adding || !newEmail.trim()} type="submit">
                <FaUserPlus size={10} /> {adding ? 'Adding…' : 'Add admin'}
              </button>
            </form>
            <p className={styles.addHint}>
              They get full admin access to every client. Someone new receives an email to choose a password; an
              existing portal login is upgraded and keeps its password.
            </p>
            {added && <AddResult result={added} />}
          </section>

          {error && <div className={styles.error}>{error.message || 'Could not load admin accounts.'}</div>}
          {loading && <div className={styles.muted}>Loading…</div>}

          {!loading && pending.length > 0 && (
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <FaClock size={12} /> Awaiting approval
              </div>
              {pending.map((a) => (
                <div key={a.id} className={styles.row}>
                  <div className={styles.who}>
                    <span className={styles.email} title={a.email}>
                      {a.email}
                    </span>
                    <span className={styles.username}>@{a.username}</span>
                  </div>
                  <span className={`${styles.pill} ${styles.pillPending}`}>
                    <FaClock size={9} /> Pending
                  </span>
                  <button
                    className={styles.approve}
                    onClick={() => act(a.id, approveAdmin)}
                    disabled={busyId === a.id}
                    type="button"
                  >
                    <FaCheck size={10} /> {busyId === a.id ? 'Approving…' : 'Approve'}
                  </button>
                </div>
              ))}
            </section>
          )}

          {!loading && (
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <FaUserShield size={12} /> Active admins
              </div>
              {active.length === 0 && <div className={styles.muted}>No active admins.</div>}
              {active.map((a) => (
                <div key={a.id} className={styles.row}>
                  <div className={styles.who}>
                    <span className={styles.email} title={a.email}>
                      {a.email}
                    </span>
                    <span className={styles.username}>@{a.username}</span>
                  </div>
                  <span className={`${styles.pill} ${styles.pillActive}`}>
                    <FaCheck size={9} /> Active
                  </span>
                  <button
                    className={styles.revoke}
                    onClick={() => act(a.id, revokeAdmin)}
                    disabled={busyId === a.id}
                    title="Revoke admin access (keeps the account)"
                    type="button"
                  >
                    <FaBan size={10} /> {busyId === a.id ? 'Revoking…' : 'Revoke'}
                  </button>
                </div>
              ))}
            </section>
          )}
        </main>
      </div>
    </>
  );
};

// What happened after "Add admin", in plain words. When the email could not be
// sent, show the set-password link so it can be passed on another way.
const AddResult = ({ result }) => {
  const [copied, setCopied] = useState(false);
  const who = result.email;
  const done =
    {
      invited: `${who} was added as an admin.`,
      promoted: `${who} already had a portal login and is now an admin.`,
      approved: `${who} was approved as an admin.`,
    }[result.outcome] || `${who} is now an admin.`;
  const mail = result.email_sent
    ? result.outcome === 'invited'
      ? ' We emailed them a link to choose a password (valid for 7 days).'
      : ' We emailed them to let them know.'
    : ` The email was not sent${result.email_error ? ` (${result.email_error})` : ''}.`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.set_password_url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={result.email_sent ? styles.notice : styles.warn} role="status">
      {done}
      {mail}
      {result.set_password_url && (
        <div className={styles.linkRow}>
          <span>Send them this link yourself (single use, 7 days):</span>
          <input className={styles.addInput} readOnly value={result.set_password_url} aria-label="Set-password link" />
          <button className={styles.revoke} onClick={copy} type="button">
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminAccounts;
