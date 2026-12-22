import React, { useState } from 'react';

export default function GuestProfileForm({ customer, busy, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setNotice('');
    setError('');
    try {
      const updatedCustomer = await onSave(form);
      setForm({
        name: updatedCustomer.name,
        email: updatedCustomer.email,
        phone: updatedCustomer.phone,
      });
      setNotice('Your account details have been updated.');
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return <form className="guest-details-form profile-edit-form" onSubmit={submit}>
    <label>Your name<input required autoComplete="name" maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
    <label>Email address<input required type="email" autoComplete="email" maxLength="254" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
    <label>Phone number<input required type="tel" autoComplete="tel" maxLength="24" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
    {error && <p className="inline-notice" role="alert">{error}</p>}
    {notice && <p className="inline-notice profile-success" role="status">{notice}</p>}
    <div className="profile-form-actions">
      <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      <button className="button button-outline" type="button" onClick={onCancel}>Done</button>
    </div>
  </form>;
}
