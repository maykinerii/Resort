import React from 'react';
import { checkinTime, checkoutTime, formatBookingDate } from '../bookingTimes.js';

export default function AdminAvailabilityCalendar({
  villa,
  bookings,
  reservations,
  month,
  statusFilter,
  onMonthChange,
  excludedBookingId,
  selectedDates,
  onDateSelect,
  selectionType = 'booking',
}) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const label = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const villaBookings = bookings.filter((item) =>
    item.stay === villa && item.id !== excludedBookingId && !['rejected', 'cancelled'].includes(item.status));
  const rejectedBookings = bookings.filter((item) => item.stay === villa && item.status === 'rejected');
  const villaReservations = reservations.filter((item) => item.stay === villa);
  const today = new Date().toISOString().slice(0, 10);

  function getStatus(day) {
    const date = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (villaReservations.some((item) => date >= item.checkin && date < item.checkout)) return 'reserved';
    const activeBooking = villaBookings.find((item) => date >= item.checkin && date < item.checkout);
    if (activeBooking?.status === 'approved') return 'booked';
    if (activeBooking) return 'pending';
    if (rejectedBookings.some((item) => date >= item.checkin && date < item.checkout)) return 'rejected';
    return 'available';
  }

  function canSelectDate(date, status) {
    if (!onDateSelect || date < today) return false;
    const startsNewRange = !selectedDates?.checkin || selectedDates.checkout || date <= selectedDates.checkin;
    if (startsNewRange) return status === 'available' || status === 'rejected';
    if (status === 'reserved') return false;

    const nights = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${selectedDates.checkin}T00:00:00Z`)) / 86400000;
    if (nights < 1 || nights > 30) return false;
    return ![...villaBookings, ...villaReservations].some((item) =>
      selectedDates.checkin < item.checkout && item.checkin < date);
  }

  function selectDate(date) {
    const startsNewRange = !selectedDates?.checkin || selectedDates.checkout || date <= selectedDates.checkin;
    onDateSelect(date, startsNewRange ? 'checkin' : 'checkout');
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
        const isSelected = date === selectedDates?.checkin || date === selectedDates?.checkout;
        const isInSelectedRange = selectedDates?.checkin && selectedDates?.checkout &&
          date > selectedDates.checkin && date < selectedDates.checkout;
        const description = `${status === 'pending' ? 'pending request' : status === 'reserved' ? 'admin reserved' : status}${isBookingCheckoutDate
          ? `; check-out by ${checkoutTime}, possible new check-in from ${checkinTime} if otherwise available`
          : ''}`;
        const dimmed = statusFilter !== 'all' && status !== statusFilter;
        const className = `calendar-day day-${status}${isBookingCheckoutDate ? ' checkout-boundary' : ''}${isSelected ? ' selected' : ''}${isInSelectedRange ? ' selected-range' : ''}${dimmed ? ' filtered-out' : ''}`;
        const ariaLabel = `${date}: ${description}${isSelected ? ' (selected)' : ''}${isInSelectedRange ? ' (in selected range)' : ''}`;
        return onDateSelect
          ? <button className={className} key={date} type="button" disabled={!canSelectDate(date, status)} aria-label={ariaLabel} title={ariaLabel} onClick={() => selectDate(date)}>{day}</button>
          : <span className={className} key={date} aria-label={ariaLabel} title={ariaLabel}>{day}</span>;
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
    <p className="calendar-hint">{onDateSelect
      ? selectionType === 'booking'
        ? selectedDates?.checkin && !selectedDates.checkout
          ? `Check-in ${formatBookingDate(selectedDates.checkin)} selected. Choose an available checkout date.`
          : selectedDates?.checkin && selectedDates.checkout
            ? `Selected: ${formatBookingDate(selectedDates.checkin)} at ${checkinTime} to ${formatBookingDate(selectedDates.checkout)} by ${checkoutTime}. Select another available date to start over.`
            : `Choose an available check-in date, then an available checkout date. Check-in is ${checkinTime}; check-out is by ${checkoutTime}.`
        : selectedDates?.checkin && !selectedDates.checkout
          ? `Start date ${formatBookingDate(selectedDates.checkin)} selected. Choose an available end date.`
          : selectedDates?.checkin && selectedDates.checkout
            ? `Selected: ${formatBookingDate(selectedDates.checkin)} to ${formatBookingDate(selectedDates.checkout)}. Select another available date to start over.`
            : 'Choose an available start date, then an available end date. Dates through the day before the end date will be blocked.'
      : `Colored booking dates are overnight stays. Check-out is by ${checkoutTime}; the check-out date can be available for a new check-in from ${checkinTime}.`}</p>
  </div>;
}
