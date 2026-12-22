import React, { useEffect, useState } from 'react';
import { checkinTime, checkoutTime } from '../bookingTimes.js';

function emptyForm(stay = '') {
  return { name: '', email: '', phone: '', stay, checkin: '', checkout: '', guests: '2', note: '' };
}

export default function DateManagementForm({ villas, busy, initialStay, onStayChange, onCreateBooking, onReserveDates }) {
  const [mode, setMode] = useState('block');
  const [form, setForm] = useState(() => emptyForm(initialStay || villas[0]?.name || ''));
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const stay = villas.some((villa) => villa.name === form.stay) ? form.stay : villas[0]?.name || '';
    if (stay !== form.stay) setForm((current) => ({ ...current, stay }));
  }, [form.stay, villas]);

  useEffect(() => {
    if (villas.some((villa) => villa.name === initialStay) && initialStay !== form.stay) {
      setForm((current) => ({ ...current, stay: initialStay }));
    }
  }, [form.stay, initialStay, villas]);

  async function submit(event) {
    event.preventDefault();
    const result = mode === 'booking'
      ? await onCreateBooking({ ...form, guests: Number(form.guests) })
      : await onReserveDates({ stay: form.stay, checkin: form.checkin, checkout: form.checkout, note: form.note });
    if (result) setForm((current) => ({ ...emptyForm(current.stay), guests: current.guests }));
  }

  return <section className="admin-date-manager">
    <div className="admin-date-mode-selector" role="group" aria-label="Choose what to add to the calendar">
      <button className={mode === 'block' ? 'active' : ''} type="button" aria-pressed={mode === 'block'} onClick={() => setMode('block')}>Block dates</button>
      <button className={mode === 'booking' ? 'active' : ''} type="button" aria-pressed={mode === 'booking'} onClick={() => setMode('booking')}>Direct booking</button>
    </div>
    <p>{mode === 'booking'
      ? 'Record a guest booked directly by the resort. This creates an approved booking and blocks the dates.'
      : 'Block dates for maintenance, private events, owner use, or other unavailable periods.'}</p>
    {mode === 'booking' && <p className="calendar-hint">Direct bookings use check-in at {checkinTime} and check-out by {checkoutTime}. The checkout date may accept another check-in from {checkinTime}.</p>}
    <form className="admin-form" onSubmit={submit}>
      <label>Stay<select required disabled={!villas.length} value={form.stay} onChange={(event) => {
        setForm({ ...form, stay: event.target.value });
        onStayChange(event.target.value);
      }}>{villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}</select></label>
      <div className="admin-date-fields">
        <label>Check in<input required type="date" min={mode === 'booking' ? today : undefined} value={form.checkin} onChange={(event) => setForm({ ...form, checkin: event.target.value, checkout: form.checkout && event.target.value >= form.checkout ? '' : form.checkout })} /></label>
        <label>Check out<input required type="date" min={form.checkin || (mode === 'booking' ? today : undefined)} value={form.checkout} onChange={(event) => setForm({ ...form, checkout: event.target.value })} /></label>
      </div>
      {mode === 'booking' ? <>
        <label>Guest name<input required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Email address<input required type="email" maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Phone number<input required type="tel" maxLength="24" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Guests<select required value={form.guests} onChange={(event) => setForm({ ...form, guests: event.target.value })}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}</select></label>
      </> : <label>Note <span className="optional">(optional)</span><input maxLength="200" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Maintenance, private event, owner use…" /></label>}
      <button className="button button-dark" type="submit" disabled={busy || !villas.length}>{mode === 'booking' ? 'Confirm direct booking' : 'Block dates'}</button>
    </form>
  </section>;
}
