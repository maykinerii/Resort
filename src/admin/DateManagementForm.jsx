import React, { useEffect, useState } from 'react';
import AdminAvailabilityCalendar from './AdminAvailabilityCalendar.jsx';
import { checkinTime, checkoutTime, formatBookingDate } from '../bookingTimes.js';

function emptyForm(stay = '') {
  return { name: '', email: '', phone: '', stay, checkin: '', checkout: '', guests: '2', note: '' };
}

export default function DateManagementForm({
  villas,
  bookings,
  reservations,
  busy,
  initialStay,
  onStayChange,
  calendarFilter,
  onCalendarFilterChange,
  onCreateBooking,
  onReserveDates,
}) {
  const [mode, setMode] = useState('block');
  const [form, setForm] = useState(() => emptyForm(initialStay || villas[0]?.name || ''));
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    const stay = villas.some((villa) => villa.name === form.stay) ? form.stay : villas[0]?.name || '';
    if (stay !== form.stay) setForm((current) => ({ ...current, stay, checkin: '', checkout: '' }));
  }, [form.stay, villas]);

  useEffect(() => {
    if (villas.some((villa) => villa.name === initialStay) && initialStay !== form.stay) {
      setForm((current) => ({ ...current, stay: initialStay, checkin: '', checkout: '' }));
    }
  }, [form.stay, initialStay, villas]);

  function selectCalendarDate(date, selection) {
    setForm((current) => selection === 'checkin'
      ? { ...current, checkin: date, checkout: '' }
      : { ...current, checkout: date });
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setForm((current) => ({ ...current, checkin: '', checkout: '' }));
  }

  async function submit(event) {
    event.preventDefault();
    const result = mode === 'booking'
      ? await onCreateBooking({ ...form, guests: Number(form.guests) })
      : await onReserveDates({ stay: form.stay, checkin: form.checkin, checkout: form.checkout, note: form.note });
    if (result) setForm((current) => ({ ...emptyForm(current.stay), guests: current.guests }));
  }

  return <section className="admin-date-manager">
    <div className="admin-date-mode-selector" role="group" aria-label="Choose what to add to the calendar">
      <button className={mode === 'block' ? 'active' : ''} type="button" aria-pressed={mode === 'block'} onClick={() => switchMode('block')}>Block dates</button>
      <button className={mode === 'booking' ? 'active' : ''} type="button" aria-pressed={mode === 'booking'} onClick={() => switchMode('booking')}>Direct booking</button>
    </div>
    <p>{mode === 'booking'
      ? 'Record a guest booked directly by the resort. This creates an approved booking and blocks the dates.'
      : 'Block dates for maintenance, private events, owner use, or other unavailable periods.'}</p>
    <form className="admin-form" onSubmit={submit}>
      <label>Stay<select required disabled={!villas.length} value={form.stay} onChange={(event) => {
        setForm({ ...form, stay: event.target.value, checkin: '', checkout: '' });
        onStayChange(event.target.value);
      }}>{villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}</select></label>
      <label>Highlight dates<select value={calendarFilter} onChange={(event) => onCalendarFilterChange(event.target.value)}>
        <option value="all">All dates</option>
        <option value="available">Available</option>
        <option value="pending">Pending requests</option>
        <option value="booked">Booked</option>
        <option value="reserved">Admin reserved</option>
        <option value="rejected">Rejected requests</option>
      </select></label>
      <AdminAvailabilityCalendar
        villa={form.stay}
        bookings={bookings}
        reservations={reservations}
        month={calendarMonth}
        statusFilter={calendarFilter}
        onMonthChange={setCalendarMonth}
        selectedDates={form}
        onDateSelect={selectCalendarDate}
        selectionType={mode}
      />
      {form.checkin && form.checkout && <p className="admin-date-selection" aria-live="polite">
        {mode === 'booking'
          ? `Check-in: ${formatBookingDate(form.checkin)} at ${checkinTime} · Check-out: ${formatBookingDate(form.checkout)} by ${checkoutTime}`
          : `Selected block: ${formatBookingDate(form.checkin)} to ${formatBookingDate(form.checkout)}`}
      </p>}
      {mode === 'booking' ? <>
        <label>Guest name<input required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Email address<input required type="email" maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Phone number<input required type="tel" maxLength="24" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Guests<select required value={form.guests} onChange={(event) => setForm({ ...form, guests: event.target.value })}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'guest' : 'guests'}</option>)}</select></label>
      </> : <label>Note <span className="optional">(optional)</span><input maxLength="200" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Maintenance, private event, owner use…" /></label>}
      <button className="button button-dark" type="submit" disabled={busy || !villas.length || !form.checkin || !form.checkout}>{mode === 'booking' ? 'Confirm direct booking' : 'Block dates'}</button>
    </form>
  </section>;
}
