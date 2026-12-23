import React, { useState } from 'react';
import { apiRequest } from '../api.js';
import { checkinTime, checkoutTime, formatBookingDate, formatBookingDateTime } from '../bookingTimes.js';
import AdminAvailabilityCalendar from './AdminAvailabilityCalendar.jsx';

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

export default function BookingRequests({
  bookings,
  reservations,
  villas,
  busy,
  bookingFilter,
  setBookingFilter,
  notice,
  notifications,
  perform,
}) {
  const [editingBookingId, setEditingBookingId] = useState('');
  const [editForm, setEditForm] = useState({ stay: '', checkin: '', checkout: '' });
  const [editNote, setEditNote] = useState('');
  const [bookingNotes, setBookingNotes] = useState({});
  const [editCalendarMonth, setEditCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const filteredBookings = bookings.filter((item) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'booked') return item.status === 'approved';
    return item.status === bookingFilter;
  });

  function startEditing(item) {
    setEditingBookingId(item.id);
    setEditForm({ stay: item.stay, checkin: item.checkin, checkout: item.checkout });
    setEditNote('');
    const [year, month] = item.checkin.split('-').map(Number);
    setEditCalendarMonth(new Date(year, month - 1, 1));
  }

  function selectEditDate(date, selection) {
    setEditForm((current) => selection === 'checkin'
      ? { ...current, checkin: date, checkout: '' }
      : { ...current, checkout: date });
  }

  async function saveBookingChanges(event, item) {
    event.preventDefault();
    const result = await perform(
      () => apiRequest(`/api/admin/bookings/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...editForm, note: editNote }),
      }),
      'Booking details updated and the guest was notified.',
    );
    if (result) setEditingBookingId('');
  }

  function cancelBooking(item) {
    if (!window.confirm(`Cancel ${item.name}'s booking and release its dates? Any payment refund must be handled separately.`)) return;
    perform(
      () => apiRequest(`/api/admin/bookings/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled', note: bookingNotes[item.id] || '' }),
      }),
      'Booking cancelled and dates released. The guest was notified.',
    );
  }

  return <section className="admin-booking-section">
    <div className="admin-section-heading">
      <div><span className="eyebrow">GUEST REQUESTS</span><h2>Booking requests</h2></div>
      <span className="admin-item-count">{bookings.length} {bookings.length === 1 ? 'request' : 'requests'}</span>
    </div>
    {notice && <p className="admin-page-notice" role="status">{notice}</p>}
    <p className="notification-config">Guest notifications: email {notifications.email ? 'ready' : 'not configured'} · SMS {notifications.sms ? 'ready' : 'not configured'}</p>
    <div className="admin-booking-filters" role="group" aria-label="Filter booking requests">
      {[
        ['all', 'All requests'],
        ['pending', 'Pending'],
        ['booked', 'Booked'],
        ['rejected', 'Rejected'],
        ['cancelled', 'Cancelled'],
      ].map(([filter, label]) => {
        const count = filter === 'all'
          ? bookings.length
          : bookings.filter((item) => filter === 'booked' ? item.status === 'approved' : item.status === filter).length;
        return <button
          className={`admin-filter-button${bookingFilter === filter ? ' active' : ''}`}
          type="button"
          key={filter}
          aria-pressed={bookingFilter === filter}
          onClick={() => setBookingFilter(filter)}
        >{label}<span>{count}</span></button>;
      })}
    </div>
    <div className="admin-booking-list">
      {filteredBookings.length === 0 && <p className="empty-admin">{bookings.length === 0 ? 'No booking requests yet.' : 'No requests match this filter.'}</p>}
      {filteredBookings.map((item) => <article className="admin-booking" key={item.id}>
        <div className="admin-booking-details">
          <div className="admin-booking-title"><strong>{item.name}</strong><span className={`booking-status status-${item.status}`}>{item.status}</span></div>
          <div className="admin-booking-facts">
            <span><strong>Stay:</strong> {item.stay}</span>
            <span><strong>Check-in:</strong> {formatBookingDate(item.checkin)} at {checkinTime}</span>
            <span><strong>Check-out:</strong> {formatBookingDate(item.checkout)} by {checkoutTime}</span>
            <span><strong>Guests:</strong> {item.guests}</span>
            <span><strong>Contact:</strong> {item.email} · {item.phone}</span>
            <span><strong>Booking:</strong> {item.customerId ? 'Guest account' : 'Guest booking'} · Ref {item.reference}</span>
          </div>
          <div className="admin-booking-timestamps">
            {item.createdAt && <span><strong>Requested:</strong> <time dateTime={item.createdAt}>{formatBookingDateTime(item.createdAt)}</time></span>}
            {item.updatedAt && Date.parse(item.updatedAt) > Date.parse(item.createdAt) && <span><strong>Last updated:</strong> <time dateTime={item.updatedAt}>{formatBookingDateTime(item.updatedAt)}</time></span>}
          </div>
          {item.adminNote && <span className="admin-booking-note-summary"><strong>Latest resort feedback:</strong> {item.adminNote}</span>}
          <strong className="admin-estimate">{Number.isFinite(item.estimatedTotalPhp) ? `${formatPhp(item.estimatedTotalPhp)} estimated` : 'No estimate available'}</strong>
          {item.paymentMethod
            ? <span className="admin-booking-payment"><strong>Payment:</strong> {item.paymentMethod} · transaction reference {item.paymentReference} · verify before approval</span>
            : <span className="admin-booking-payment">Admin-created booking · no online payment recorded</span>}
          {item.paymentProofId && <a
            className="admin-payment-proof"
            href={`/api/admin/payment-proofs/${encodeURIComponent(item.paymentProofId)}`}
            target="_blank"
            rel="noopener noreferrer"
          ><img src={`/api/admin/payment-proofs/${encodeURIComponent(item.paymentProofId)}`} alt={`Payment proof screenshot from ${item.name}`} />View payment proof</a>}
        </div>
        {editingBookingId === item.id && <form className="admin-booking-edit-form" onSubmit={(event) => saveBookingChanges(event, item)}>
          <label>Villa<select required value={editForm.stay} onChange={(event) => setEditForm({
            ...editForm,
            stay: event.target.value,
            checkin: '',
            checkout: '',
          })}>
            {villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}
          </select></label>
          <div className="admin-booking-availability">
            <strong>Availability for {editForm.stay}</strong>
            <p className="calendar-hint">The booking you’re editing is excluded; its current dates will be released if you save the change.</p>
            <AdminAvailabilityCalendar
              villa={editForm.stay}
              bookings={bookings}
              reservations={reservations}
              month={editCalendarMonth}
              statusFilter="all"
              onMonthChange={setEditCalendarMonth}
              excludedBookingId={item.id}
              selectedDates={editForm}
              onDateSelect={selectEditDate}
            />
          </div>
          <p>Check-in is {checkinTime}; check-out is by {checkoutTime}. Date changes are sent to the guest using configured notifications.</p>
          <label>Reason or note for the guest<textarea required minLength="2" maxLength="500" rows="3" value={editNote} onChange={(event) => setEditNote(event.target.value)} placeholder="Explain why the dates or villa are changing." /></label>
          <div className="admin-actions">
            <button className="button button-dark" type="submit" disabled={busy || !villas.length || !editForm.checkin || !editForm.checkout || editNote.trim().length < 2}>Save changes</button>
            <button className="button button-outline" type="button" disabled={busy} onClick={() => setEditingBookingId('')}>Cancel edit</button>
          </div>
        </form>}
        {['pending', 'approved'].includes(item.status) && <div className="admin-actions">
          <label className="admin-booking-note-field">Reason or note for the guest <span className="optional">(required to decline or cancel)</span>
            <textarea maxLength="500" rows="2" value={bookingNotes[item.id] || ''} onChange={(event) => setBookingNotes({
              ...bookingNotes,
              [item.id]: event.target.value,
            })} placeholder="Add context for the guest…" />
          </label>
          {item.status === 'pending' && <>
            <button className="button button-dark" type="button" disabled={busy} onClick={() => perform(
              () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved', note: bookingNotes[item.id] || '' }) }),
              'Booking approved and the guest was notified.',
            )}>Approve</button>
            <button className="button button-outline" type="button" disabled={busy || (bookingNotes[item.id] || '').trim().length < 2} onClick={() => perform(
              () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected', note: bookingNotes[item.id] || '' }) }),
              'Booking declined and the guest was notified.',
            )}>Decline</button>
          </>}
          <button className="button button-outline" type="button" disabled={busy} onClick={() => startEditing(item)}>Change villa/dates</button>
          <button className="button button-danger" type="button" disabled={busy || (bookingNotes[item.id] || '').trim().length < 2} onClick={() => cancelBooking(item)}>Cancel booking</button>
        </div>}
      </article>)}
    </div>
  </section>;
}
