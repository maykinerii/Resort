import React from 'react';
import { checkinTime, checkoutTime } from '../bookingTimes.js';

export default function AdminAvailabilityCalendar({ villa, bookings, reservations, month, statusFilter, onMonthChange }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const label = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const villaBookings = bookings.filter((item) =>
    item.stay === villa && !['rejected', 'cancelled'].includes(item.status));
  const rejectedBookings = bookings.filter((item) => item.stay === villa && item.status === 'rejected');
  const villaReservations = reservations.filter((item) => item.stay === villa);

  function getStatus(day) {
    const date = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (villaReservations.some((item) => date >= item.checkin && date < item.checkout)) return 'reserved';
    const activeBooking = villaBookings.find((item) => date >= item.checkin && date < item.checkout);
    if (activeBooking?.status === 'approved') return 'booked';
    if (activeBooking) return 'pending';
    if (rejectedBookings.some((item) => date >= item.checkin && date < item.checkout)) return 'rejected';
    return 'available';
  }

  return <div className="availability-calendar admin-availability-calendar">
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
        const status = getStatus(day);
        const date = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isBookingCheckoutDate = villaBookings.some((item) => item.checkout === date);
        const description = `${status === 'pending' ? 'pending request' : status === 'reserved' ? 'admin reserved' : status}${isBookingCheckoutDate
          ? `; check-out by ${checkoutTime}, possible new check-in from ${checkinTime} if otherwise available`
          : ''}`;
        const dimmed = statusFilter !== 'all' && status !== statusFilter;
        return <span className={`calendar-day day-${status}${isBookingCheckoutDate ? ' checkout-boundary' : ''}${dimmed ? ' filtered-out' : ''}`} key={date} aria-label={`${date}: ${description}`} title={`${date}: ${description}`}>{day}</span>;
      })}
    </div>
    <div className="calendar-legend" aria-label="Availability legend">
      <span><i className="legend-dot available" /> Available</span>
      <span><i className="legend-dot pending" /> Pending request</span>
      <span><i className="legend-dot booked" /> Booked</span>
      <span><i className="legend-dot reserved" /> Admin reserved</span>
      <span><i className="legend-dot rejected" /> Rejected request</span>
      <span><i className="legend-dot checkout-boundary" /> Check-out date</span>
    </div>
    <p className="calendar-hint">Colored booking dates are overnight stays. Check-out is by {checkoutTime}; the check-out date can be available for a new check-in from {checkinTime}.</p>
  </div>;
}
