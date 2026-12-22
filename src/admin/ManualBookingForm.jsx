import React, { useEffect, useState } from 'react';

function emptyForm(stay = '') {
  return { name: '', email: '', phone: '', stay, checkin: '', checkout: '', guests: '2' };
}

export default function ManualBookingForm({ villas, busy, onCreate }) {
  const [form, setForm] = useState(() => emptyForm(villas[0]?.name || ''));
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      stay: villas.some((villa) => villa.name === current.stay) ? current.stay : villas[0]?.name || '',
    }));
  }, [villas]);

  async function submit(event) {
    event.preventDefault();
    const result = await onCreate({ ...form, guests: Number(form.guests) });
    if (result) setForm(emptyForm(form.stay));
  }

  return <section className="admin-management-section admin-manual-booking">
    <h2>Confirm a direct booking</h2>
    <p>Create a confirmed booking for a guest booked directly by the resort. It is approved immediately, prevents overlapping dates, and does not wait for guest approval.</p>
    <form className="admin-form" onSubmit={submit}>
      <label>Guest name<input required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label>Email address<input required type="email" maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>Phone number<input required type="tel" maxLength="24" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
      <label>Stay<select required disabled={!villas.length} value={form.stay} onChange={(event) => setForm({ ...form, stay: event.target.value })}>{villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}</select></label>
      <div className="admin-date-fields">
        <label>Check in<input required type="date" min={today} value={form.checkin} onChange={(event) => setForm({ ...form, checkin: event.target.value, checkout: form.checkout && event.target.value >= form.checkout ? '' : form.checkout })} /></label>
        <label>Check out<input required type="date" min={form.checkin || today} value={form.checkout} onChange={(event) => setForm({ ...form, checkout: event.target.value })} /></label>
      </div>
      <label>Guests<select required value={form.guests} onChange={(event) => setForm({ ...form, guests: event.target.value })}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}</select></label>
      <button className="button button-dark" type="submit" disabled={busy || !villas.length}>{busy ? 'Creating booking…' : 'Confirm booking now'}</button>
    </form>
  </section>;
}
