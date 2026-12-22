import React, { useEffect, useState } from 'react';
import { apiRequest } from './api.js';
import AdminAvailabilityCalendar from './admin/AdminAvailabilityCalendar.jsx';
import AdminOverview from './admin/AdminOverview.jsx';
import BookingRequests from './admin/BookingRequests.jsx';
import DateManagementForm from './admin/DateManagementForm.jsx';
import PaymentMethods from './admin/PaymentMethods.jsx';
import UpdatePhotoInput from './admin/UpdatePhotoInput.jsx';
import VillaCollection from './admin/VillaCollection.jsx';
import AuthPanel from './auth/AuthPanel.jsx';
import { defaultVillas, villasFromResponse } from './stays.js';

export default function AdminPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [bookingFilter, setBookingFilter] = useState('pending');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [calendarStay, setCalendarStay] = useState('');
  const [calendarFilter, setCalendarFilter] = useState('all');
  const [updates, setUpdates] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [villas, setVillas] = useState([]);
  const [notifications, setNotifications] = useState({ email: false, sms: false });
  const [updateForm, setUpdateForm] = useState({ title: '', category: '', details: '' });
  const [updatePhotos, setUpdatePhotos] = useState([]);
  const [thumbnailIndex, setThumbnailIndex] = useState(0);
  const [editingId, setEditingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function refreshDashboard() {
    const [bookingData, currentUpdates, stayData, currentPaymentMethods] = await Promise.all([
      apiRequest('/api/admin/bookings'),
      apiRequest('/api/updates'),
      apiRequest('/api/stays'),
      apiRequest('/api/admin/payment-methods'),
    ]);
    setBookings(bookingData.bookings);
    setReservations(bookingData.reservations);
    setUpdates(currentUpdates);
    setPaymentMethods(currentPaymentMethods);
    const currentVillas = villasFromResponse(stayData);
    setVillas(currentVillas);
    setCalendarStay((current) => currentVillas.some((villa) => villa.name === current)
      ? current
      : currentVillas[0]?.name || '');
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

  async function perform(action, successMessage) {
    setBusy(true);
    setNotice('');
    try {
      const result = await action();
      const completedMessage = result?.bookingReference
        ? `${successMessage} Reference ${result.bookingReference}.`
        : successMessage;
      if (result?.notifications) {
        const statuses = Object.entries(result.notifications)
          .map(([channel, status]) => `${channel}: ${status.replace('_', ' ')}`)
          .join(' · ');
        setNotice(`${completedMessage} Guest notification status — ${statuses}.`);
      } else {
        setNotice(completedMessage);
      }
      await refreshDashboard();
      return result;
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function reserveDates(reservation) {
    return perform(() => apiRequest('/api/admin/reservations', {
      method: 'POST',
      body: JSON.stringify(reservation),
    }), 'Dates reserved.');
  }

  async function createManualBooking(booking) {
    return perform(() => apiRequest('/api/admin/bookings/manual', {
      method: 'POST',
      body: JSON.stringify(booking),
    }), 'Direct booking confirmed.');
  }

  async function submitUpdate(event) {
    event.preventDefault();
    const result = await perform(async () => {
      const images = await Promise.all(updatePhotos.map(async (photo) => {
        if (!photo.file) return photo.url;
        const upload = await apiRequest('/api/admin/updates/images', {
          method: 'POST',
          body: photo.file,
          headers: { 'Content-Type': 'application/octet-stream' },
        });
        return upload.image;
      }));
      return apiRequest(
        editingId ? `/api/admin/updates/${editingId}` : '/api/admin/updates',
        {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify({ ...updateForm, images, image: images[thumbnailIndex] }),
        },
      );
    }, editingId ? 'Website update saved.' : 'Update published.');
    if (result) {
      setUpdateForm({ title: '', category: '', details: '' });
      setUpdatePhotos([]);
      setThumbnailIndex(0);
      setEditingId('');
    }
  }

  function editUpdate(update) {
    const images = Array.isArray(update.images) && update.images.length
      ? update.images
      : update.image ? [update.image] : [];
    setEditingId(update.id);
    setUpdateForm({ title: update.title, category: update.category || '', details: update.details || '' });
    setUpdatePhotos(images.map((url, index) => ({ id: `existing-${update.id}-${index}`, url })));
    setThumbnailIndex(Math.max(0, images.indexOf(update.image)));
    document.querySelector('#update-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function logout() {
    try {
      await apiRequest('/api/admin/logout', { method: 'POST' });
      window.location.assign('/#home');
    } catch (error) {
      setNotice(error.message);
    }
  }

  return <div className="admin-page">
    <header className="admin-site-header">
      <a className="brand" href="/admin" aria-label="Island dashboard"><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
    </header>
    <main className="admin-main">
      <div className="admin-page-intro">
        <span className="eyebrow">PALAWAN · ISLAND OPERATIONS</span>
        <h1>The island<br /><em>desk.</em></h1>
        <p>Booking requests, guest notes, and stories from the cove—all in one place.</p>
      </div>
      {checkingSession ? <p className="admin-loading">Opening the island desk…</p> : !isAdmin ? <section className="admin-login-card">
        {notice && <p className="inline-notice" role="status">{notice}</p>}
        <AuthPanel
          initialRole="admin"
          onGuestAuthenticated={() => window.location.assign('/#home')}
          onAdminAuthenticated={() => setIsAdmin(true)}
        />
      </section> : <section className="admin-dashboard-page">
        <div className="admin-page-toolbar">
          <div><span className="eyebrow">MANAGEMENT</span><h2>Island dashboard</h2></div>
          <button className="button button-outline" type="button" onClick={logout}>Sign out</button>
        </div>
        <AdminOverview bookings={bookings} villas={villas} />
        <BookingRequests
          bookings={bookings}
          villas={villas}
          busy={busy}
          bookingFilter={bookingFilter}
          setBookingFilter={setBookingFilter}
          notice={notice}
          notifications={notifications}
          perform={perform}
        />
        <PaymentMethods methods={paymentMethods} busy={busy} perform={perform} />

        <section className="admin-management-section">
          <h2>Manage dates</h2>
          <p>Block unavailable dates or add a direct booking. Both actions share the same stay and date controls.</p>
          <DateManagementForm
            villas={villas}
            busy={busy}
            initialStay={calendarStay}
            onStayChange={setCalendarStay}
            onCreateBooking={createManualBooking}
            onReserveDates={reserveDates}
          />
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
          <form id="update-form" className="admin-form" onSubmit={submitUpdate}>
            <label>Post title<input required maxLength="140" value={updateForm.title} onChange={(event) => setUpdateForm({ ...updateForm, title: event.target.value })} placeholder="A little something to share…" /></label>
            <label>Category <span className="optional">(optional)</span><input maxLength="80" value={updateForm.category} onChange={(event) => setUpdateForm({ ...updateForm, category: event.target.value })} placeholder="From the island" /></label>
            <label>Update details <span className="optional">(optional)</span><textarea maxLength="2000" rows="5" value={updateForm.details} onChange={(event) => setUpdateForm({ ...updateForm, details: event.target.value })} placeholder="Share more about this news from the resort…" /></label>
            <UpdatePhotoInput
              photos={updatePhotos}
              thumbnailIndex={thumbnailIndex}
              onPhotosChange={setUpdatePhotos}
              onThumbnailChange={setThumbnailIndex}
            />
            <div className="admin-actions">
              <button className="button button-dark" type="submit" disabled={busy || !updatePhotos.length}>{editingId ? 'Save changes' : 'Publish update'}</button>
              {editingId && <button className="button button-outline" type="button" onClick={() => {
                setEditingId('');
                setUpdateForm({ title: '', category: '', details: '' });
                setUpdatePhotos([]);
                setThumbnailIndex(0);
              }}>Cancel</button>}
            </div>
          </form>
          <div className="admin-update-list">{updates.map((update) => <div className="admin-reservation" key={update.id}>
            <span>{update.title}</span>
            <div className="admin-actions">
              <button className="text-button" type="button" onClick={() => editUpdate(update)}>Edit</button>
              <button className="text-button" type="button" disabled={busy} onClick={() => perform(
                () => apiRequest(`/api/admin/updates/${update.id}`, { method: 'DELETE' }),
                'Website update removed.',
              )}>Remove</button>
            </div>
          </div>)}</div>
        </section>

        <VillaCollection villas={villas} busy={busy} perform={perform} />
      </section>}
    </main>
  </div>;
}
