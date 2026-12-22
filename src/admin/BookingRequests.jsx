import React from 'react';
import { apiRequest } from '../api.js';

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

export default function BookingRequests({
  bookings,
  busy,
  bookingFilter,
  setBookingFilter,
  notice,
  notifications,
  perform,
}) {
  const filteredBookings = bookings.filter((item) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'booked') return item.status === 'approved';
    return item.status === bookingFilter;
  });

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
          <span>{item.stay} · {item.checkin} to {item.checkout} · {item.guests} {item.guests === 1 ? 'guest' : 'guests'}</span>
          <span>{item.email} · {item.phone}</span>
          <span>{item.customerId ? 'Guest account' : 'Guest booking'} · Ref {item.reference}</span>
          <strong className="admin-estimate">{Number.isFinite(item.estimatedTotalPhp) ? `${formatPhp(item.estimatedTotalPhp)} estimated` : 'No estimate available'} · no payment collected</strong>
        </div>
        {item.status === 'pending' && <div className="admin-actions">
          <button className="button button-dark" type="button" disabled={busy} onClick={() => perform(
            () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }),
            'Booking approved.',
          )}>Approve</button>
          <button className="button button-outline" type="button" disabled={busy} onClick={() => perform(
            () => apiRequest(`/api/admin/bookings/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }),
            'Booking declined.',
          )}>Decline</button>
        </div>}
      </article>)}
    </div>
  </section>;
}
