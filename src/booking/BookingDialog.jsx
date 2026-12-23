import React, { useEffect, useState } from 'react';
import GuestProfileForm from '../account/GuestProfileForm.jsx';
import AuthPanel from '../auth/AuthPanel.jsx';
import Icon from '../components/Icon.jsx';
import ImageWithFallback from '../components/ImageWithFallback.jsx';
import { checkinTime, checkoutTime, formatBookingDate, formatBookingDateTime } from '../bookingTimes.js';
import PaymentProofInput from './PaymentProofInput.jsx';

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
  paymentMethods,
  paymentDetails,
  setPaymentDetails,
  paymentProofFile,
  setPaymentProofFile,
  busy,
  notice,
  submitBooking,
  openAccount,
  onGuestAuthenticated,
  onAdminAuthenticated,
  updateCustomerProfile,
  profileBusy,
  accountValues,
}) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [accountSection, setAccountSection] = useState('info');

  useEffect(() => {
    if (modal !== 'account') {
      setEditingProfile(false);
      setAccountSection('info');
    }
  }, [modal]);

  if (!modal) return null;

  const sortedCustomerBookings = [...customerBookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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
        <div className="modal-dates"><div><span>CHECK IN</span><strong>{formatBookingDate(booking.checkin)}<small>{checkinTime}</small></strong></div><div><span>CHECK OUT</span><strong>{formatBookingDate(booking.checkout)}<small>{checkoutTime}</small></strong></div></div>
        <div className="booking-estimate"><span>{formatPhp(selectedRate)} × {nights} {nights === 1 ? 'night' : 'nights'}</span><strong>{formatPhp(selectedRate * nights)}</strong><small>Total due by bank/e-wallet transfer · Philippine pesos</small></div>
        <form className="guest-details-form" onSubmit={submitBooking}>
          <div className="guest-payment-step">
            <span className="eyebrow">PAYMENT BEFORE REQUEST</span>
            <h3>Complete your transfer</h3>
            {paymentMethods.length > 0 ? <>
              <label>Choose a bank or e-wallet<select required value={paymentDetails.paymentMethodId} onChange={(event) => setPaymentDetails({ ...paymentDetails, paymentMethodId: event.target.value })}>
                {paymentMethods.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}
              </select></label>
              {paymentMethods.filter((method) => method.id === paymentDetails.paymentMethodId).map((method) => <div className="guest-payment-instructions" key={method.id}>
                <img src={method.qrImage} alt={`${method.name} payment QR code`} />
                <strong>{method.name}</strong><span>Account name: {method.accountName}</span><span>Account number: {method.accountNumber}</span>
                <span>Transfer {formatPhp(selectedRate * nights)} and enter the transaction reference below.</span>
              </div>)}
              <label>Payment transaction reference<input required minLength="3" maxLength="100" value={paymentDetails.paymentReference} onChange={(event) => setPaymentDetails({ ...paymentDetails, paymentReference: event.target.value })} placeholder="Reference from your payment receipt" /></label>
              <PaymentProofInput file={paymentProofFile} onFileChange={setPaymentProofFile} />
              <label className="payment-complete-check"><input required type="checkbox" checked={paymentDetails.paymentCompleted} onChange={(event) => setPaymentDetails({ ...paymentDetails, paymentCompleted: event.target.checked })} /><span>I have completed the transfer for the amount shown above.</span></label>
              <p className="demo-caption">The resort will verify your transaction reference and screenshot before approving your booking request. Proof is only available to resort admins.</p>
            </> : <p className="inline-notice" role="status">Booking is temporarily unavailable until the resort configures a payment method.</p>}
          </div>
          {customer ? <div className="account-booking-note"><strong>Booking with your account</strong><span>{customer.name} · {customer.email} · {customer.phone}</span></div> : <div className="account-booking-note"><span>Want faster booking next time?</span><button className="text-button" type="button" onClick={() => openAccount(true)}>Sign up or sign in</button><span>Or continue as a guest below.</span></div>}
          <label>Your name<input required autoComplete="name" maxLength="100" readOnly={Boolean(customer)} value={booking.name} onChange={(event) => setBooking({ ...booking, name: event.target.value })} /></label>
          <label>Email address<input required type="email" autoComplete="email" maxLength="254" readOnly={Boolean(customer)} value={booking.email} onChange={(event) => setBooking({ ...booking, email: event.target.value })} /></label>
          <label>Phone number<input required type="tel" autoComplete="tel" maxLength="24" readOnly={Boolean(customer)} value={booking.phone} onChange={(event) => setBooking({ ...booking, phone: event.target.value })} placeholder="+63 912 345 6789" /></label>
          {notice && <p className="inline-notice" role="alert">{notice}</p>}
          <button className="button button-dark modal-action" type="submit" disabled={busy || paymentMethods.length === 0}>{busy ? 'Submitting request…' : 'Submit paid booking request'} <Icon name="arrow" size={16} /></button>
          <p className="demo-caption">Your request and payment reference are submitted for resort review; your stay is confirmed only after approval. For changes to your dates or villa, contact the resort directly.</p>
        </form>
      </>}
      {modal === 'account' && <>
        {customer ? <>
          <span className="eyebrow">YOUR SOLARA ACCOUNT</span><h2 id="modal-title">Your account.</h2>
          <div className="account-section-switch" role="group" aria-label="Guest account sections">
            <button type="button" aria-pressed={accountSection === 'info'} className={accountSection === 'info' ? 'active' : ''} onClick={() => setAccountSection('info')}>Account info</button>
            <button type="button" aria-pressed={accountSection === 'history'} className={accountSection === 'history' ? 'active' : ''} onClick={() => setAccountSection('history')}>Booking history</button>
          </div>
          {accountSection === 'info'
            ? <section aria-label="Account information">
              <div className="account-profile-heading">
                <div><strong>{customer.name} (Guest)</strong><span>Guest account details</span></div>
                {!editingProfile && <button className="text-button" type="button" onClick={() => setEditingProfile(true)}>Edit information</button>}
              </div>
              {editingProfile
                ? <GuestProfileForm customer={customer} busy={profileBusy} onSave={updateCustomerProfile} onCancel={() => setEditingProfile(false)} />
                : <p className="account-welcome">{customer.email}<br />{customer.phone}</p>}
            </section>
            : <section aria-label="Booking history">
              <h3 className="account-bookings-title">Your booking requests</h3>
              <p className="demo-caption">For changes to your dates or villa, please contact the resort. Guest accounts cannot edit bookings.</p>
              {sortedCustomerBookings.length ? sortedCustomerBookings.map((item) => {
                const hasResortUpdate = item.updatedAt && Date.parse(item.updatedAt) > Date.parse(item.createdAt);
                const statusFeedback = {
                  approved: 'Your booking request was approved.',
                  rejected: 'Your booking request was declined.',
                  cancelled: 'Your booking was cancelled.',
                }[item.status];
                return <article className="account-booking-row" key={item.id}>
                  <div className="account-booking-heading">
                    <strong>{item.stay}</strong>
                    <span>Ref {item.reference}</span>
                  </div>
                  <span><strong>Check-in:</strong> {formatBookingDate(item.checkin)} at {checkinTime}</span>
                  <span><strong>Check-out:</strong> {formatBookingDate(item.checkout)} by {checkoutTime}</span>
                  <span><strong>Guests:</strong> {item.guests}</span>
                  <span className="booking-status"><strong>Status:</strong> {item.status}</span>
                  {Number.isFinite(item.estimatedTotalPhp) && <span className="booking-total"><strong>Estimated total:</strong> {formatPhp(item.estimatedTotalPhp)}</span>}
                  {item.createdAt && <span className="booking-request-time"><strong>Request submitted:</strong> <time dateTime={item.createdAt}>{formatBookingDateTime(item.createdAt)}</time></span>}
                  {hasResortUpdate && <span className="booking-update-time"><strong>Last resort update:</strong> <time dateTime={item.updatedAt}>{formatBookingDateTime(item.updatedAt)}</time></span>}
                  {(item.adminNote || statusFeedback) && <span className="booking-admin-note">
                    <strong>Resort feedback:</strong> {item.adminNote || statusFeedback}
                  </span>}
                </article>;
              }) : <p className="demo-caption">Your requests will show here once you book a stay.</p>}
            </section>}
        </> : <AuthPanel
          initialRole="guest"
          initialValues={accountValues}
          titleId="modal-title"
          onGuestAuthenticated={onGuestAuthenticated}
          onAdminAuthenticated={onAdminAuthenticated}
        />}
      </>}
      {modal === 'confirmed' && confirmation && <div className="confirmed"><span className="confirmed-icon"><Icon name="check" size={27} /></span><span className="eyebrow">REQUEST RECEIVED</span><h2 id="modal-title">A little closer<br /><em>to your getaway.</em></h2><p>Check-in: {formatBookingDate(booking.checkin)} at {checkinTime}. Check-out: {formatBookingDate(booking.checkout)} by {checkoutTime}. Your booking request, payment reference, and screenshot are pending resort review. We’ll contact you by email or phone once the resort verifies the transfer and reviews your dates.</p><div className="reference-number"><span>BOOKING REFERENCE</span><strong>{confirmation.bookingReference}</strong></div><button className="button button-dark modal-action" onClick={closeModal}>Back to the island</button></div>}
    </section>
  </div>;
}
