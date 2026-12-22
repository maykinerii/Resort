import React, { useState } from 'react';

const chartColors = ['#315f53', '#d2a35d', '#a96d4f', '#7f9b82', '#8795a7', '#b57c9a'];
const metrics = [
  { id: 'rent', label: 'Estimated rent' },
  { id: 'bookings', label: 'Approved bookings' },
  { id: 'nights', label: 'Booked nights' },
  { id: 'pending', label: 'Pending requests' },
];

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

function bookingNights(booking) {
  const checkin = Date.parse(`${booking.checkin}T00:00:00Z`);
  const checkout = Date.parse(`${booking.checkout}T00:00:00Z`);
  const nights = (checkout - checkin) / 86400000;
  return Number.isFinite(nights) && nights > 0 ? nights : 0;
}

function bookingValue(booking) {
  if (Number.isFinite(booking.estimatedTotalPhp)) return Math.max(booking.estimatedTotalPhp, 0);
  const rate = Number.isFinite(booking.nightlyRatePhp) ? booking.nightlyRatePhp : 0;
  return rate * bookingNights(booking);
}

function formatMetric(value, metric) {
  if (metric === 'rent') return formatPhp(value);
  const unit = metric === 'nights' ? 'night' : metric === 'pending' ? 'request' : 'booking';
  return `${value} ${unit}${value === 1 ? '' : 's'}`;
}

export default function AdminOverview({ bookings, villas }) {
  const [selectedMetric, setSelectedMetric] = useState('rent');
  const villaStats = villas.map((villa) => {
    const villaBookings = bookings.filter((booking) => booking.stay === villa.name);
    const approved = villaBookings.filter((booking) => booking.status === 'approved');
    return {
      name: villa.name,
      confirmedValue: approved.reduce((total, booking) => total + bookingValue(booking), 0),
      confirmedBookings: approved.length,
      confirmedNights: approved.reduce((total, booking) => total + bookingNights(booking), 0),
      pendingBookings: villaBookings.filter((booking) => booking.status === 'pending').length,
    };
  });
  const confirmedBookings = bookings.filter((booking) => booking.status === 'approved');
  const totalConfirmedValue = confirmedBookings.reduce((total, booking) => total + bookingValue(booking), 0);
  const totalPendingBookings = bookings.filter((booking) => booking.status === 'pending').length;
  const metricValues = villaStats.map((villa, index) => ({
    name: villa.name,
    amount: {
      rent: villa.confirmedValue,
      bookings: villa.confirmedBookings,
      nights: villa.confirmedNights,
      pending: villa.pendingBookings,
    }[selectedMetric],
    color: chartColors[index % chartColors.length],
  }));
  const metricTotal = metricValues.reduce((total, villa) => total + villa.amount, 0);
  let chartPosition = 0;
  const chartSlices = metricValues.map((villa) => {
    const start = chartPosition;
    chartPosition += metricTotal ? (villa.amount / metricTotal) * 100 : 0;
    return { ...villa, start, end: chartPosition };
  });
  const chartBackground = metricTotal
    ? `conic-gradient(${chartSlices.map((slice) => `${slice.color} ${slice.start}% ${slice.end}%`).join(', ')})`
    : '#e8e4d9';
  const metricLabel = metrics.find((metric) => metric.id === selectedMetric)?.label.toLowerCase();

  return <section className="admin-overview" aria-labelledby="admin-overview-heading">
    <div className="admin-overview-heading">
      <div><span className="eyebrow">AT A GLANCE</span><h2 id="admin-overview-heading">Operations overview</h2></div>
      <span className="admin-overview-caption">All recorded requests · estimated values, not payments received</span>
    </div>
    <div className="admin-overview-stats">
      <article><span>Confirmed rental value</span><strong>{formatPhp(totalConfirmedValue)}</strong><small>Approved bookings</small></article>
      <article><span>Approved bookings</span><strong>{confirmedBookings.length}</strong><small>Across all villas</small></article>
      <article><span>Pending requests</span><strong>{totalPendingBookings}</strong><small>Awaiting review</small></article>
      <article><span>Villa collection</span><strong>{villas.length}</strong><small>Available stays</small></article>
    </div>
    <div className="admin-villa-performance">
      <div className="admin-villa-performance-heading">
        <h3>Villa comparison</h3>
        <label className="admin-chart-filter">Show
          <select value={selectedMetric} onChange={(event) => setSelectedMetric(event.target.value)} aria-label="Choose villa chart metric">
            {metrics.map((metric) => <option key={metric.id} value={metric.id}>{metric.label}</option>)}
          </select>
        </label>
      </div>
      {villaStats.length ? <div className="admin-pie-layout">
        <div
          className="admin-pie-chart"
          role="img"
          aria-label={`Villa comparison by ${metricLabel}: ${chartSlices.map((slice) => `${slice.name}, ${formatMetric(slice.amount, selectedMetric)}`).join('; ')}`}
          style={{ background: chartBackground }}
        />
        <ul className="admin-pie-legend">
          {chartSlices.map((slice) => <li key={slice.name}>
            <span className="admin-pie-legend-swatch" style={{ background: slice.color }} />
            <span className="admin-pie-legend-name">{slice.name}</span>
            <strong>{formatMetric(slice.amount, selectedMetric)}</strong>
          </li>)}
        </ul>
      </div> : <p className="empty-admin">Add a villa to see booking summaries.</p>}
      <div className="admin-villa-summary-list">
        {villaStats.map((villa) => <article className="admin-villa-summary" key={villa.name}>
          <strong>{villa.name}</strong>
          <span>{formatPhp(villa.confirmedValue)} estimated rent</span>
          <span>{villa.confirmedBookings} approved · {villa.confirmedNights} booked nights · {villa.pendingBookings} pending</span>
        </article>)}
      </div>
    </div>
  </section>;
}
