import React, { useState } from 'react';
import { apiRequest } from '../api.js';

const emptyGuestForm = { name: '', email: '', phone: '', password: '' };

export default function AuthPanel({
  initialRole = 'guest',
  initialValues = {},
  titleId,
  onGuestAuthenticated,
  onAdminAuthenticated,
  showRoleSelector = true,
}) {
  const [role, setRole] = useState(initialRole);
  const [guestMode, setGuestMode] = useState('login');
  const [guestForm, setGuestForm] = useState(() => ({ ...emptyGuestForm, ...initialValues }));
  const [adminPassword, setAdminPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function submitGuest(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const result = await apiRequest(`/api/customer/${guestMode === 'signup' ? 'signup' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(guestForm),
      });
      onGuestAuthenticated(result.customer, guestMode);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitAdmin(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const loginResult = await apiRequest('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password: adminPassword }),
      });
      if (!loginResult.authenticated) throw new Error('Admin sign-in could not be verified. Please try again.');
      const session = await apiRequest('/api/admin/session');
      if (!session.authenticated) throw new Error('Admin session was not established. Please sign in again.');
      setAdminPassword('');
      onAdminAuthenticated();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  function selectRole(nextRole) {
    setRole(nextRole);
    setNotice('');
  }

  return <div className="auth-panel">
    {showRoleSelector && <div className="auth-role-switch" role="group" aria-label="Choose sign-in type">
      <button className={role === 'guest' ? 'active' : ''} type="button" aria-pressed={role === 'guest'} onClick={() => selectRole('guest')}>Guest</button>
      <button className={role === 'admin' ? 'active' : ''} type="button" aria-pressed={role === 'admin'} onClick={() => selectRole('admin')}>Admin</button>
    </div>}
    <span className="eyebrow">{role === 'guest' ? 'YOUR SOLARA ACCOUNT' : 'STAFF ACCESS'}</span>
    <h2 id={titleId}>{role === 'guest' ? <>A little easier<br />next time.</> : 'Admin sign in'}</h2>
    <p>{role === 'guest' ? 'Sign in to view your booking requests or create an account.' : 'Sign in to review requests and manage the resort.'}</p>
    {role === 'guest' ? <>
      <div className="account-mode-switch">
        <button className={guestMode === 'login' ? 'active' : ''} type="button" onClick={() => { setGuestMode('login'); setNotice(''); }}>Sign in</button>
        <button className={guestMode === 'signup' ? 'active' : ''} type="button" onClick={() => { setGuestMode('signup'); setNotice(''); }}>Create account</button>
      </div>
      <form className="guest-details-form auth-form" onSubmit={submitGuest}>
        {guestMode === 'signup' && <>
          <label>Your name<input required autoComplete="name" maxLength="100" value={guestForm.name} onChange={(event) => setGuestForm({ ...guestForm, name: event.target.value })} /></label>
          <label>Phone number<input required type="tel" autoComplete="tel" maxLength="24" placeholder="+63 912 345 6789" value={guestForm.phone} onChange={(event) => setGuestForm({ ...guestForm, phone: event.target.value })} /></label>
        </>}
        <label>Email address<input required type="email" autoComplete="email" maxLength="254" value={guestForm.email} onChange={(event) => setGuestForm({ ...guestForm, email: event.target.value })} /></label>
        <label>Password<input required type="password" minLength="12" maxLength="128" autoComplete={guestMode === 'signup' ? 'new-password' : 'current-password'} value={guestForm.password} onChange={(event) => setGuestForm({ ...guestForm, password: event.target.value })} /></label>
        {notice && <p className="inline-notice" role="alert">{notice}</p>}
        <button className="button button-dark modal-action" type="submit" disabled={busy}>{busy ? 'Please wait…' : guestMode === 'signup' ? 'Create account' : 'Sign in'}</button>
        <p className="demo-caption">You can continue as a guest without creating an account.</p>
      </form>
    </> : <form className="admin-form auth-admin-form" onSubmit={submitAdmin}>
      <label>Admin password<input required type="password" maxLength="128" autoComplete="current-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} /></label>
      {notice && <p className="inline-notice" role="alert">{notice}</p>}
      <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>}
  </div>;
}
