import React, { useEffect, useState } from 'react';
import { defaultVillas, villasFromResponse } from './stays.js';

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

function AdminAvailabilityCalendar({ villa, bookings, reservations, month, statusFilter, onMonthChange }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;
  const label = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const villaBookings = bookings.filter((item) => item.stay === villa && item.status !== 'rejected');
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
        const description = status === 'pending' ? 'pending request' : status === 'reserved' ? 'admin reserved' : status;
        const dimmed = statusFilter !== 'all' && status !== statusFilter;
        return <span className={`calendar-day day-${status}${dimmed ? ' filtered-out' : ''}`} key={date} aria-label={`${date}: ${description}`} title={`${date}: ${description}`}>{day}</span>;
      })}
    </div>
    <div className="calendar-legend" aria-label="Availability legend">
      <span><i className="legend-dot available" /> Available</span>
      <span><i className="legend-dot pending" /> Pending request</span>
      <span><i className="legend-dot booked" /> Booked</span>
      <span><i className="legend-dot reserved" /> Admin reserved</span>
      <span><i className="legend-dot rejected" /> Rejected request</span>
    </div>
  </div>;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}

export default function AdminPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState('');
  const [bookings, setBookings] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [bookingFilter, setBookingFilter] = useState('all');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [calendarStay, setCalendarStay] = useState('');
  const [calendarFilter, setCalendarFilter] = useState('all');
  const [updates, setUpdates] = useState([]);
  const [villas, setVillas] = useState([]);
  const [notifications, setNotifications] = useState({ email: false, sms: false });
  const [reservationForm, setReservationForm] = useState({ stay: '', checkin: '', checkout: '', note: '' });
  const [updateForm, setUpdateForm] = useState({ title: '', category: '', image: '' });
  const [editingId, setEditingId] = useState('');
  const [villaForm, setVillaForm] = useState({ name: '', detail: '', nightlyRatePhp: '', image: '', tag: '' });
  const [editingVillaId, setEditingVillaId] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function refreshDashboard() {
    const [bookingData, currentUpdates, stayData] = await Promise.all([
      apiRequest('/api/admin/bookings'),
      apiRequest('/api/updates'),
      apiRequest('/api/stays'),
    ]);
    setBookings(bookingData.bookings);
    setReservations(bookingData.reservations);
    setUpdates(currentUpdates);
    const currentVillas = villasFromResponse(stayData);
    setVillas(currentVillas);
    setCalendarStay((current) => currentVillas.some((villa) => villa.name === current)
      ? current
      : currentVillas[0]?.name || '');
    setReservationForm((current) => ({
      ...current,
      stay: currentVillas.some((villa) => villa.name === current.stay)
        ? current.stay
        : currentVillas[0]?.name || defaultVillas[0].name,
    }));
  }

  useEffect(() => {
    apiRequest('/api/admin/session')
      .then((result) => {
        setIsAdmin(result.authenticated);
        setNotifications(result.notifications);
      })
      .catch((error) => setNotice(error.message))
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    refreshDashboard().catch((error) => setNotice(error.message));
  }, [isAdmin]);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await apiRequest('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      setPassword('');
      setIsAdmin(true);
      setNotice('Welcome to the island desk.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function perform(action, successMessage) {
    setBusy(true);
    setNotice('');
    try {
      const result = await action();
      if (result?.notifications) {
        const statuses = Object.entries(result.notifications)
          .map(([channel, status]) => `${channel}: ${status.replace('_', ' ')}`)
          .join(' · ');
        setNotice(`${successMessage} Guest notification status — ${statuses}.`);
      } else {
        setNotice(successMessage);
      }
      await refreshDashboard();
      return result;
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReservation(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest('/api/admin/reservations', {
      method: 'POST',
      body: JSON.stringify(reservationForm),
    }), 'Dates reserved.');
    if (result) setReservationForm((current) => ({ ...current, checkin: '', checkout: '', note: '' }));
  }

  async function submitUpdate(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest(
      editingId ? `/api/admin/updates/${editingId}` : '/api/admin/updates',
      { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(updateForm) },
    ), editingId ? 'Website update saved.' : 'Update published.');
    if (result) {
      setUpdateForm({ title: '', category: '', image: '' });
      setEditingId('');
    }
  }

  async function submitVilla(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest(
      editingVillaId ? `/api/admin/villas/${editingVillaId}` : '/api/admin/villas',
      {
        method: editingVillaId ? 'PUT' : 'POST',
        body: JSON.stringify({ ...villaForm, nightlyRatePhp: Number(villaForm.nightlyRatePhp) }),
      },
    ), editingVillaId ? 'Villa details saved.' : 'Villa added to the collection.');
    if (result) {
      setVillaForm({ name: '', detail: '', nightlyRatePhp: '', image: '', tag: '' });
      setEditingVillaId('');
    }
  }

  function editVilla(villa) {
    setEditingVillaId(villa.id);
    setVillaForm({
      name: villa.name,
      detail: villa.detail,
      nightlyRatePhp: villa.nightlyRatePhp,
      image: villa.image,
      tag: villa.tag,
    });
    document.querySelector('#villa-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function deleteVilla(villa) {
    if (!window.confirm(`Remove ${villa.name} from the villa collection? Existing bookings will remain in the records.`)) return;
    const result = await perform(
      () => apiRequest(`/api/admin/villas/${villa.id}`, { method: 'DELETE' }),
      `${villa.name} removed.`,
    );
    if (result && editingVillaId === villa.id) {
      setEditingVillaId('');
      setVillaForm({ name: '', detail: '', nightlyRatePhp: '', image: '', tag: '' });
    }
  }

  async function logout() {
    try {
      await apiRequest('/api/admin/logout', { method: 'POST' });
      setIsAdmin(false);
      setBookings([]);
      setReservations([]);
      setNotice('You have signed out.');
    } catch (error) {
      setNotice(error.message);
    }
  }

  const filteredBookings = bookings.filter((item) => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'booked') return item.status === 'approved';
    return item.status === bookingFilter;
  });

  return <div className="admin-page">
    <header className="admin-site-header">
      <a className="brand" href="/"><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
      <a className="admin-back-link" href="/">← Back to the resort</a>
    </header>
    <main className="admin-main">
      <div className="admin-page-intro">
        <span className="eyebrow">PALAWAN · ISLAND OPERATIONS</span>
        <h1>The island<br /><em>desk.</em></h1>
        <p>Booking requests, guest notes, and stories from the cove—all in one place.</p>
      </div>
      {checkingSession ? <p className="admin-loading">Opening the island desk…</p> : !isAdmin ? <section className="admin-login-card">
        <span className="eyebrow">STAFF ACCESS</span>
        <h2>Admin sign in</h2>
        <p>Sign in to review guest requests and update the website.</p>
        <form className="admin-form" onSubmit={login}>
          <label>Admin password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {notice && <p className="inline-notice" role="alert">{notice}</p>}
          <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</button>
        </form>
      </section> : <section className="admin-dashboard-page">
        <div className="admin-page-toolbar">
          <div><span className="eyebrow">MANAGEMENT</span><h2>Island dashboard</h2></div>
          <button className="button button-outline" type="button" onClick={logout}>Sign out</button>
        </div>
        <section className="admin-booking-section">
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
        </section>

        <section className="admin-management-section">
          <h2>Reserve dates</h2>
          <p>Block dates for maintenance, private events, or owner use.</p>
          <div className="admin-calendar-toolbar">
            <label htmlFor="admin-calendar-villa">Availability for</label>
            <select id="admin-calendar-villa" value={calendarStay} disabled={!villas.length} onChange={(event) => setCalendarStay(event.target.value)}>
              {villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}
            </select>
            <label htmlFor="admin-calendar-filter">Highlight dates</label>
            <select id="admin-calendar-filter" value={calendarFilter} onChange={(event) => setCalendarFilter(event.target.value)}>
              <option value="all">All dates</option>
              <option value="available">Available</option>
              <option value="pending">Pending requests</option>
              <option value="booked">Booked</option>
              <option value="reserved">Admin reserved</option>
              <option value="rejected">Rejected requests</option>
            </select>
          </div>
          {calendarStay
            ? <AdminAvailabilityCalendar villa={calendarStay} bookings={bookings} reservations={reservations} month={calendarMonth} statusFilter={calendarFilter} onMonthChange={setCalendarMonth} />
            : <p className="empty-admin">Add a villa to view its availability calendar.</p>}
          <form className="admin-form" onSubmit={submitReservation}>
            <label>Stay<select required disabled={!villas.length} value={reservationForm.stay} onChange={(event) => setReservationForm({ ...reservationForm, stay: event.target.value })}>{villas.map((villa) => <option key={villa.id} value={villa.name}>{villa.name}</option>)}</select></label>
            <div className="admin-date-fields">
              <label>Check in<input required type="date" value={reservationForm.checkin} onChange={(event) => setReservationForm({ ...reservationForm, checkin: event.target.value })} /></label>
              <label>Check out<input required type="date" min={reservationForm.checkin} value={reservationForm.checkout} onChange={(event) => setReservationForm({ ...reservationForm, checkout: event.target.value })} /></label>
            </div>
            <label>Note <span className="optional">(optional)</span><input maxLength="200" value={reservationForm.note} onChange={(event) => setReservationForm({ ...reservationForm, note: event.target.value })} placeholder="Private event, maintenance…" /></label>
            <button className="button button-dark" type="submit" disabled={busy || !villas.length}>Reserve dates</button>
          </form>
          <div className="admin-reservation-list">
            {reservations.map((item) => <div className="admin-reservation" key={item.id}>
              <span>{item.stay}: {item.checkin} to {item.checkout}{item.note && ` · ${item.note}`}</span>
              <button className="text-button" type="button" disabled={busy} onClick={() => perform(
                () => apiRequest(`/api/admin/reservations/${item.id}`, { method: 'DELETE' }),
                'Admin reservation released.',
              )}>Release</button>
            </div>)}
          </div>
        </section>

        <section className="admin-management-section">
          <h2>Website updates</h2>
          <p>Share a new story from the island or edit one already published.</p>
          <form className="admin-form" onSubmit={submitUpdate}>
            <label>Post title<input required maxLength="140" value={updateForm.title} onChange={(event) => setUpdateForm({ ...updateForm, title: event.target.value })} placeholder="A little something to share…" /></label>
            <label>Category<input required maxLength="80" value={updateForm.category} onChange={(event) => setUpdateForm({ ...updateForm, category: event.target.value })} placeholder="From the island" /></label>
            <label>Image URL <span className="optional">(optional)</span><input type="url" value={updateForm.image} onChange={(event) => setUpdateForm({ ...updateForm, image: event.target.value })} placeholder="https://…" /></label>
            <div className="admin-actions">
              <button className="button button-dark" type="submit" disabled={busy}>{editingId ? 'Save changes' : 'Publish update'}</button>
              {editingId && <button className="button button-outline" type="button" onClick={() => { setEditingId(''); setUpdateForm({ title: '', category: '', image: '' }); }}>Cancel</button>}
            </div>
          </form>
          <div className="admin-update-list">{updates.map((update) => <div className="admin-reservation" key={update.id}>
            <span>{update.title}</span>
            <div className="admin-actions">
              <button className="text-button" type="button" onClick={() => { setEditingId(update.id); setUpdateForm({ title: update.title, category: update.category, image: update.image }); }}>Edit</button>
              <button className="text-button" type="button" disabled={busy} onClick={() => perform(
                () => apiRequest(`/api/admin/updates/${update.id}`, { method: 'DELETE' }),
                'Website update removed.',
              )}>Remove</button>
            </div>
          </div>)}</div>
        </section>

        <section className="admin-management-section">
          <div className="admin-section-heading">
            <div><span className="eyebrow">YOUR STAYS</span><h2>Villa collection</h2></div>
            <span className="admin-item-count">{villas.length} {villas.length === 1 ? 'villa' : 'villas'}</span>
          </div>
          <p>Add a new place to stay or refresh the details and nightly rate guests see.</p>
          <form id="villa-form" className="admin-form admin-villa-form" onSubmit={submitVilla}>
            <label>Villa name<input required minLength="2" maxLength="100" value={villaForm.name} onChange={(event) => setVillaForm({ ...villaForm, name: event.target.value })} placeholder="e.g. The Coral Cottage" /></label>
            <label>Short description<input required maxLength="300" value={villaForm.detail} onChange={(event) => setVillaForm({ ...villaForm, detail: event.target.value })} placeholder="What makes this stay special?" /></label>
            <label>Nightly rate · PHP<input required type="number" min="1" max="10000000" step="1" value={villaForm.nightlyRatePhp} onChange={(event) => setVillaForm({ ...villaForm, nightlyRatePhp: event.target.value })} placeholder="5000" /></label>
            <label>Photo URL<input required type="url" maxLength="1000" value={villaForm.image} onChange={(event) => setVillaForm({ ...villaForm, image: event.target.value })} placeholder="https://…" /></label>
            <label>Small badge<input required maxLength="100" value={villaForm.tag} onChange={(event) => setVillaForm({ ...villaForm, tag: event.target.value })} placeholder="A little more private" /></label>
            <div className="admin-actions admin-villa-form-actions">
              <button className="button button-dark" type="submit" disabled={busy}>{editingVillaId ? 'Save villa details' : 'Add villa'}</button>
              {editingVillaId && <button className="button button-outline" type="button" onClick={() => { setEditingVillaId(''); setVillaForm({ name: '', detail: '', nightlyRatePhp: '', image: '', tag: '' }); }}>Cancel</button>}
            </div>
          </form>
          <div className="admin-villa-list">
            {villas.length === 0 && <p className="empty-admin">No villas yet. Add your first stay using the form above.</p>}
            {villas.map((villa) => <article className="admin-villa-card" key={villa.id}>
              <img src={villa.image} alt="" />
              <div className="admin-villa-copy">
                <span className="eyebrow">{villa.tag}</span>
                <h3>{villa.name}</h3>
                <p>{villa.detail}</p>
                <strong>{formatPhp(villa.nightlyRatePhp)} <span>/ night</span></strong>
              </div>
              <div className="admin-actions">
                <button className="button button-outline" type="button" disabled={busy} onClick={() => editVilla(villa)}>Edit</button>
                <button className="button button-danger" type="button" disabled={busy} onClick={() => deleteVilla(villa)}>Delete</button>
              </div>
            </article>)}
          </div>
        </section>
      </section>}
    </main>
  </div>;
}
