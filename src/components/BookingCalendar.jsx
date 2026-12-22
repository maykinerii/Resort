import React from 'react';
import { checkinTime, checkoutTime } from '../bookingTimes.js';

export default function BookingCalendar({ month, reservations, booking, onMonthChange, onDateSelect }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const label = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];

  function dateStatus(date) {
    const active = reservations.find((reservation) => date >= reservation.checkin && date < reservation.checkout);
    return active?.status || 'available';
  }

  function formatDate(day) {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return <div className="availability-calendar">
    <div className="calendar-heading">
      <strong>{label}</strong>
      <div>
        <button type="button" aria-label="Previous month" onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))}>‹</button>
        <button type="button" aria-label="Next month" onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))}>›</button>
      </div>
    </div>
    <div className="calendar-grid calendar-weekdays">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
    <div className="calendar-grid">
      {cells.map((day, index) => {
        if (!day) return <span className="calendar-empty" key={`empty-${index}`} />;
        const date = formatDate(day);
        const status = dateStatus(date);
        const isBookingCheckoutDate = reservations.some((reservation) =>
          reservation.checkout === date && ['booked', 'pending'].includes(reservation.status));
        const isCheckoutBoundary = booking.checkin && date > booking.checkin;
        const unavailable = (status !== 'available' && !isCheckoutBoundary) || new Date(year, monthIndex, day) < today;
        const selected = date === booking.checkin || date === booking.checkout;
        const checkoutNote = isBookingCheckoutDate
          ? ` Check-out by ${checkoutTime}; another check-in may begin from ${checkinTime} if available.`
          : '';
        return <button
          className={`calendar-day day-${status}${selected ? ' selected' : ''}${isBookingCheckoutDate ? ' checkout-boundary' : ''}`}
          key={date}
          type="button"
          disabled={unavailable}
          aria-label={`${date}: ${status}.${checkoutNote}`}
          title={`${date}: ${status}.${checkoutNote}`}
          onClick={() => onDateSelect(date)}
        >{day}</button>;
      })}
    </div>
    <div className="calendar-legend" aria-label="Booking legend">
      <span><i className="legend-dot available" /> Available</span>
      <span><i className="legend-dot reserved" /> Admin reserved</span>
      <span><i className="legend-dot booked" /> Booked</span>
      <span><i className="legend-dot pending" /> Awaiting approval</span>
    </div>
    <p className="calendar-hint">Check-in is at {checkinTime}; check-out is by {checkoutTime}. Booked dates cover overnight stays through the night before check-out. A new stay can begin on a checkout date from {checkinTime}, if available.</p>
  </div>;
}
