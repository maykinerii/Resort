import React, { useEffect, useState } from 'react';
import GuestProfileForm from '../account/GuestProfileForm.jsx';
import AuthPanel from '../auth/AuthPanel.jsx';
import Icon from '../components/Icon.jsx';
import ImageWithFallback from '../components/ImageWithFallback.jsx';

export default function BookingDialog({
  modal,
  closeModal,
  selectedStay,
  booking,
  setBooking,
  nights,
  selectedRate,
  customer,
  customerBookings,
  confirmation,
  busy,
  notice,
  submitBooking,
  openAccount,
  logoutCustomer,
  onGuestAuthenticated,
  onAdminAuthenticated,
  updateCustomerProfile,
  profileBusy,
  accountValues,
}) {
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    if (modal !== 'account') setEditingProfile(false);
  }, [modal]);

  if (!modal) return null;

  const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount);

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
    <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <button className="modal-close" aria-label="Close" onClick={closeModal}><Icon name="close" /></button>
      {modal === 'booking' && <>
        <span className="eyebrow">YOUR ISLAND STAY</span><h2 id="modal-title">A little closer<br />to <em>the water.</em></h2>
        <div className="modal-stay"><ImageWithFallback src={selectedStay.image} alt="" /><div><strong>{selectedStay.name}</strong><span>{booking.guests} {booking.guests === '1' ? 'guest' : 'guests'} · {nights} {nights === 1 ? 'night' : 'nights'}</span></div></div>
        <div className="modal-dates"><div><span>CHECK IN</span><strong>{new Date(`${booking.checkin}T00:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}</strong></div><div><span>CHECK OUT</span><strong>{new Date(`${booking.checkout}T00:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}</strong></div></div>
        <div className="booking-estimate"><span>{formatPhp(selectedRate)} × {nights} {nights === 1 ? 'night' : 'nights'}</span><strong>{formatPhp(selectedRate * nights)}</strong><small>Estimated total · Philippine pesos · no payment collected now</small></div>
        <form className="guest-details-form" onSubmit={submitBooking}>
          {customer ? <div className="account-booking-note"><strong>Booking with your account</strong><span>{customer.name} · {customer.email} · {customer.phone}</span></div> : <div className="account-booking-note"><span>Want faster booking next time?</span><button className="text-button" type="button" onClick={() => openAccount(true)}>Sign up or sign in</button><span>Or continue as a guest below.</span></div>}
          <label>Your name<input required autoComplete="name" maxLength="100" readOnly={Boolean(customer)} value={booking.name} onChange={(event) => setBooking({ ...booking, name: event.target.value })} /></label>
          <label>Email address<input required type="email" autoComplete="email" maxLength="254" readOnly={Boolean(customer)} value={booking.email} onChange={(event) => setBooking({ ...booking, email: event.target.value })} /></label>
          <label>Phone number<input required type="tel" autoComplete="tel" maxLength="24" readOnly={Boolean(customer)} value={booking.phone} onChange={(event) => setBooking({ ...booking, phone: event.target.value })} placeholder="+63 912 345 6789" /></label>
          {notice && <p className="inline-notice" role="alert">{notice}</p>}
          <button className="button button-dark modal-action" type="submit" disabled={busy}>{busy ? 'Sending request…' : 'Send booking request'} <Icon name="arrow" size={16} /></button>
          <p className="demo-caption">No payment is taken. Your stay is confirmed only after the resort approves your request.</p>
        </form>
      </>}
      {modal === 'account' && <>
        {customer ? <>
          <span className="eyebrow">YOUR SOLARA ACCOUNT</span><h2 id="modal-title">Your account.</h2>
          <div className="account-profile-heading">
            <div><strong>{customer.name} (Guest)</strong><span>Guest account details</span></div>
            {!editingProfile && <button className="text-button" type="button" onClick={() => setEditingProfile(true)}>Edit information</button>}
          </div>
          {editingProfile
            ? <GuestProfileForm customer={customer} busy={profileBusy} onSave={updateCustomerProfile} onCancel={() => setEditingProfile(false)} />
            : <p className="account-welcome">{customer.email}<br />{customer.phone}</p>}
          <h3 className="account-bookings-title">Your booking requests</h3>
          {customerBookings.length ? customerBookings.map((item) => <div className="account-booking-row" key={item.id}><strong>{item.stay}</strong><span>{item.checkin} to {item.checkout} · {item.status}</span>{Number.isFinite(item.estimatedTotalPhp) && <span>{formatPhp(item.estimatedTotalPhp)} estimated</span>}</div>) : <p className="demo-caption">Your requests will show here once you book a stay.</p>}
          <button className="button button-outline modal-action" type="button" disabled={profileBusy} onClick={logoutCustomer}>Sign out and continue as guest</button>
        </> : <AuthPanel
          initialRole="guest"
          initialValues={accountValues}
          titleId="modal-title"
          onGuestAuthenticated={onGuestAuthenticated}
          onAdminAuthenticated={onAdminAuthenticated}
        />}
      </>}
      {modal === 'confirmed' && confirmation && <div className="confirmed"><span className="confirmed-icon"><Icon name="check" size={27} /></span><span className="eyebrow">REQUEST RECEIVED</span><h2 id="modal-title">A little closer<br /><em>to your getaway.</em></h2><p>Your request is pending approval. We’ll contact you by email or phone once the resort reviews your dates. No payment is taken now.</p><div className="reference-number"><span>BOOKING REFERENCE</span><strong>{confirmation.bookingReference}</strong></div><button className="button button-dark modal-action" onClick={closeModal}>Back to the island</button></div>}
    </section>
  </div>;
}
