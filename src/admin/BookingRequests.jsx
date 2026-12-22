import React, { useState } from 'react';
import { apiRequest } from '../api.js';
import { checkinTime, checkoutTime, formatBookingDate } from '../bookingTimes.js';

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

export default function BookingRequests({
  bookings,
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
  const today = new Date().toISOString().slice(0, 10);
  const filteredBookings = bookings.filter((item) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'booked') return item.status === 'approved';
    return item.status === bookingFilter;
  });

  function startEditing(item) {
    setEditingBookingId(item.id);
    setEditForm({ stay: item.stay, checkin: item.checkin, checkout: item.checkout });
  }

  async function saveBookingChanges(event, item) {
    event.preventDefault();
    const result = await perform(
      () => apiRequest(`/api/admin/bookings/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      }),
      'Booking details updated.',
    );
    if (result) setEditingBookingId('');
  }

  function cancelBooking(item) {
    if (!window.confirm(`Cancel ${item.name}'s booking and release its dates? Any payment refund must be handled separately.`)) return;
    perform(
      () => apiRequest(`/api/admin/bookings/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      }),
      'Booking cancelled and dates released.',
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
          <span>{item.stay} · Check-in {formatBookingDate(item.checkin)} at {checkinTime} · Check-out {formatBookingDate(item.checkout)} by {checkoutTime} · {item.guests} {item.guests === 1 ? 'guest' : 'guests'}</span>
          <span>{item.email} · {item.phone}</span>
          <span>{item.customerId ? 'Guest account' : 'Guest booking'} · Ref {item.reference}</span>
          <strong className="admin-estimate">{Number.isFinite(item.estimatedTotalPhp) ? `${formatPhp(item.estimatedTotalPhp)} estimated` : 'No estimate available'}</strong>
          {item.paymentMethod
            ? <span>Payment submitted via {item.paymentMethod} · transaction reference {item.paymentReference} · verify before approval</span>
            : <span>Admin-created booking · no online payment recorded</span>}
          {item.paymentProofId && <a
            className="admin-payment-proof"
            href={`/api/admin/payment-proofs/${encodeURIComponent(item.paymentProofId)}`}
            target="_blank"
            rel="noopener noreferrer"
          ><img src={`/api/admin/payment-proofs/${encodeURIComponent(item.paymentProofId)}`} alt={`Payment proof screenshot from ${item.name}`} />View payment proof</a>}
        </div>
        {editingBookingId === item.id && <form className="admin-booking-edit-form" onSubmit={(event) => saveBookingChanges(event, item)}>
          <label>Villa<select required value={editForm.stay} onChange={(event) => setEditForm({ ...editForm, stay: event.target.value })}>
            {villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}
          </select></label>
          <div className="admin-date-fields">
            <label>Check-in date<input required type="date" min={today} value={editForm.checkin} onChange={(event) => setEditForm({
              ...editForm,
              checkin: event.target.value,
              checkout: editForm.checkout && editForm.checkout <= event.target.value ? '' : editForm.checkout,
            })} /></label>
            <label>Check-out date<input required type="date" min={editForm.checkin || today} value={editForm.checkout} onChange={(event) => setEditForm({ ...editForm, checkout: event.target.value })} /></label>
          </div>
          <p>Check-in is {checkinTime}; check-out is by {checkoutTime}. Date changes are sent to the guest using configured notifications.</p>
          <div className="admin-actions">
            <button className="button button-dark" type="submit" disabled={busy || !villas.length}>Save changes</button>
            <button className="button button-outline" type="button" disabled={busy} onClick={() => setEditingBookingId('')}>Cancel edit</button>
          </div>
        </form>}
        {['pending', 'approved'].includes(item.status) && <div className="admin-actions">
          {item.status === 'pending' && <>
            <button className="button button-dark" type="button" disabled={busy} onClick={() => perform(
              () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }),
              'Booking approved.',
            )}>Approve</button>
            <button className="button button-outline" type="button" disabled={busy} onClick={() => perform(
              () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }),
              'Booking declined.',
            )}>Decline</button>
          </>}
          <button className="button button-outline" type="button" disabled={busy} onClick={() => startEditing(item)}>Change villa/dates</button>
          <button className="button button-danger" type="button" disabled={busy} onClick={() => cancelBooking(item)}>Cancel booking</button>
        </div>}
      </article>)}
    </div>
  </section>;
}
