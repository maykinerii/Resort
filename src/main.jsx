import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import AdminPage from './Admin.jsx';
import './styles.css';

const originalUpdates = [
  {
    id: '1',
    category: 'A little island news',
    title: 'The island is at its loveliest right now',
    date: 'December 12, 2026',
    image: 'https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '2',
    category: 'From our kitchen',
    title: 'A merienda by the shore',
    date: 'November 28, 2026',
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '3',
    category: 'Good to know',
    title: 'A slower morning, the island way',
    date: 'November 04, 2026',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  },
];

const defaultStays = [
  { id: 'garden-hideaway', name: 'Garden Hideaway', detail: 'A tucked-away garden suite for two', nightlyRatePhp: 2000, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85', tag: 'A little more private' },
  { id: 'ocean-house', name: 'Ocean House', detail: 'Wake up to the water, right outside', nightlyRatePhp: 5000, image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=85', tag: 'Our most-loved stay' },
  { id: 'palm-residence', name: 'The Palm Residence', detail: 'Room for everyone, with room to spare', nightlyRatePhp: 10000, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85', tag: 'A little extra room' },
];

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

function Icon({ name, size = 18 }) {
  const paths = {
    arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    person: <><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    leaf: <><path d="M20 4c-9 0-15 4-15 11a5 5 0 0 0 5 5c7 0 11-6 10-16Z" /><path d="M4 21c2-5 6-9 12-12" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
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

function Calendar({ month, reservations, booking, onMonthChange, onDateSelect }) {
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
        const isCheckoutBoundary = booking.checkin && date > booking.checkin;
        const unavailable = (status !== 'available' && !isCheckoutBoundary) || new Date(year, monthIndex, day) < today;
        const selected = date === booking.checkin || date === booking.checkout;
        return <button
          className={`calendar-day day-${status}${selected ? ' selected' : ''}`}
          key={date}
          type="button"
          disabled={unavailable}
          aria-label={`${date}: ${status}`}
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
    <p className="calendar-hint">Select a free date for check-in, then another free date for check-out.</p>
  </div>;
}

function App() {
  const [updates, setUpdates] = useState(originalUpdates);
  const [stays, setStays] = useState(defaultStays);
  const [booking, setBooking] = useState({ checkin: '', checkout: '', guests: '2', stay: defaultStays[0].name, name: '', email: '', phone: '' });
  const [modal, setModal] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [accountMode, setAccountMode] = useState('login');
  const [accountForm, setAccountForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [customerBookings, setCustomerBookings] = useState([]);
  const [returnToBooking, setReturnToBooking] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [availability, setAvailability] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiRequest('/api/updates').then(setUpdates).catch((error) => setNotice(error.message));
    apiRequest('/api/stays').then(({ villas }) => {
      setStays(villas);
      setBooking((current) => ({
        ...current,
        stay: villas.some((villa) => villa.name === current.stay) ? current.stay : villas[0]?.name || '',
      }));
    }).catch((error) => setNotice(error.message));
    apiRequest('/api/customer/session').then((result) => {
      if (result.authenticated) {
        setCustomer(result.customer);
        setBooking((current) => ({ ...current, ...result.customer }));
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!booking.stay) {
      setAvailability([]);
      return;
    }
    const month = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}`;
    apiRequest(`/api/availability?stay=${encodeURIComponent(booking.stay)}&month=${month}`)
      .then((result) => setAvailability(result.reservations))
      .catch((error) => setNotice(error.message));
  }, [booking.stay, calendarMonth]);

  useEffect(() => {
    if (!customer) {
      setCustomerBookings([]);
      return;
    }
    apiRequest('/api/customer/bookings')
      .then((result) => setCustomerBookings(result.bookings))
      .catch((error) => setNotice(error.message));
  }, [customer]);

  const nights = useMemo(() => {
    if (!booking.checkin || !booking.checkout) return 0;
    const difference = (new Date(`${booking.checkout}T00:00:00`) - new Date(`${booking.checkin}T00:00:00`)) / 86400000;
    return Number.isFinite(difference) && difference > 0 ? difference : 0;
  }, [booking.checkin, booking.checkout]);
  const selectedStay = stays.find((stay) => stay.name === booking.stay) || stays[0];
  const selectedRate = selectedStay?.nightlyRatePhp || 0;

  function openBooking(event) {
    event.preventDefault();
    if (!selectedStay) {
      setNotice('Our villa collection is being updated. Please check back soon.');
      return;
    }
    if (!booking.checkin || !booking.checkout || !nights) {
      setNotice('Choose valid available check-in and check-out dates.');
      return;
    }
    if (availability.some((reservation) => reservation.checkin < booking.checkout && booking.checkin < reservation.checkout)) {
      setNotice('Those dates include nights that are already reserved or awaiting approval. Please choose another range.');
      return;
    }
    setNotice('');
    setModal('booking');
  }

  function selectCalendarDate(date) {
    setNotice('');
    if (!booking.checkin || booking.checkout || date <= booking.checkin) {
      setBooking((current) => ({ ...current, checkin: date, checkout: '' }));
    } else {
      setBooking((current) => ({ ...current, checkout: date }));
    }
  }

  async function submitBooking(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const result = await apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ ...booking, guests: Number(booking.guests) }),
      });
      setConfirmation(result);
      setModal('confirmed');
      setAvailability((current) => [...current, { checkin: booking.checkin, checkout: booking.checkout, status: 'pending' }]);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  function openAccount(fromBooking = false) {
    setReturnToBooking(fromBooking);
    setAccountMode('login');
    setAccountForm((current) => ({
      ...current,
      name: customer?.name || booking.name || current.name,
      email: customer?.email || booking.email || current.email,
      phone: customer?.phone || booking.phone || current.phone,
      password: '',
    }));
    setNotice('');
    setModal('account');
  }

  async function submitAccount(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const result = await apiRequest(`/api/customer/${accountMode === 'signup' ? 'signup' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(accountForm),
      });
      setCustomer(result.customer);
      setBooking((current) => ({ ...current, ...result.customer }));
      setAccountForm((current) => ({ ...current, password: '' }));
      setNotice(accountMode === 'signup' ? 'Your guest account is ready.' : 'Welcome back.');
      setModal(returnToBooking ? 'booking' : '');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function logoutCustomer() {
    try {
      await apiRequest('/api/customer/logout', { method: 'POST' });
      setCustomer(null);
      setNotice('You have signed out. You can continue as a guest.');
      setModal(returnToBooking ? 'booking' : '');
    } catch (error) {
      setNotice(error.message);
    }
  }

  function closeModal() {
    setModal('');
    setConfirmation(null);
  }

  return (
    <>
      <header className={`site-header${menuOpen ? ' nav-open' : ''}`}>
        <a className="brand" href="#home" aria-label="Solara Cove home" onClick={() => setMenuOpen(false)}><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
        <nav className="main-nav" id="primary-navigation" aria-label="Main navigation">
          <a href="#stay" onClick={() => setMenuOpen(false)}>The stay</a>
          <a href="#experience" onClick={() => setMenuOpen(false)}>Island life</a>
          <a href="#journal" onClick={() => setMenuOpen(false)}>Journal</a>
          <a href="/admin" onClick={() => setMenuOpen(false)}>Admin</a>
          <button className="header-account" type="button" onClick={() => { setMenuOpen(false); openAccount(); }}>{customer ? 'My account' : 'Sign in'}</button>
        </nav>
        <div className="header-actions">
          <a className="header-book" href="#booking" aria-label="Book your stay" onClick={() => setMenuOpen(false)}>
            <span className="book-long">Book your stay</span><span className="book-short">Book</span><Icon name="arrow" size={16} />
          </a>
        </div>
        <button
          className="mobile-nav-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        ><span /><span /><span /></button>
      </header>

      <main>
        <section className="hero" id="home">
          <img className="hero-image" src="https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=2200&q=90" alt="Soft waves rolling onto a tropical island shore" />
          <div className="hero-shade" />
          <div className="hero-copy">
            <p className="eyebrow light-eyebrow"><span /> MABUHAY · A LITTLE ISLAND, ALL YOURS</p>
            <h1>Find your<br /><em>slower side.</em></h1>
            <p className="hero-description">Between Palawan’s turquoise sea and emerald hills,<br className="desktop-break" /> a warmer kind of island welcome is waiting.</p>
            <a className="hero-link" href="#experience">Find your island rhythm <span><Icon name="arrow" /></span></a>
          </div>
          <div className="hero-caption"><Icon name="pin" size={15} /> A tucked-away cove in Palawan, Philippines</div>
        </section>

        <section className="booking-section" id="booking">
          <div className="booking-intro"><span className="eyebrow">YOUR ISLAND, YOUR DATES</span><h2>Make room<br />for a little <em>nothing.</em></h2></div>
          <Calendar month={calendarMonth} reservations={availability} booking={booking} onMonthChange={setCalendarMonth} onDateSelect={selectCalendarDate} />
          <form className="booking-form" onSubmit={openBooking}>
            <label className="booking-field stay-field"><span>YOUR STAY</span><select aria-label="Choose your stay" disabled={!stays.length} value={booking.stay} onChange={(event) => setBooking({ ...booking, stay: event.target.value, checkin: '', checkout: '' })}>{stays.map((stay) => <option key={stay.id} value={stay.name}>{stay.name}</option>)}</select></label>
            <label className="booking-field"><span><Icon name="calendar" size={16} /> CHECK IN</span><input aria-label="Check-in date" required type="date" min={new Date().toISOString().slice(0, 10)} value={booking.checkin} onChange={(event) => setBooking({ ...booking, checkin: event.target.value })} /></label>
            <label className="booking-field"><span><Icon name="calendar" size={16} /> CHECK OUT</span><input aria-label="Check-out date" required type="date" min={booking.checkin || new Date().toISOString().slice(0, 10)} value={booking.checkout} onChange={(event) => setBooking({ ...booking, checkout: event.target.value })} /></label>
            <label className="booking-field guests-field"><span><Icon name="person" size={16} /> GUESTS</span><select aria-label="Number of guests" value={booking.guests} onChange={(event) => setBooking({ ...booking, guests: event.target.value })}><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4">4 guests</option><option value="5">5 guests</option><option value="6">6 guests</option></select></label>
            <button className="button button-dark booking-submit" type="submit" disabled={!selectedStay}>Request to book <Icon name="arrow" size={16} /></button>
            {notice && !modal && <p className="inline-notice" role="status">{notice}</p>}
          </form>
        </section>

        <section className="welcome section-wrap" id="experience">
          <div className="welcome-image-wrap"><img src="https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1300&q=85" alt="A calm resort pool surrounded by palms" /><span className="image-note"><Icon name="leaf" size={17} /> Dahan-dahan · take it slow</span></div>
          <div className="welcome-copy">
            <span className="eyebrow">A WARM ISLAND WELCOME</span>
            <h2>Less itinerary.<br /><em>More instinct.</em></h2>
            <p>At Solara Cove in Palawan, the days follow the tide. Drift out on a banca, linger over a home-cooked merienda, and let our island hospitality take care of the rest.</p>
            <div className="welcome-details"><div><strong>12</strong><span>thoughtful stays</span></div><div><strong>1</strong><span>Palawan cove</span></div><div><strong>∞</strong><span>ways to slow down</span></div></div>
            <a className="text-link" href="#stay">A little more about us <Icon name="arrow" size={16} /></a>
          </div>
        </section>

        <section className="stays-section" id="stay">
          <div className="section-wrap">
            <div className="section-heading"><div><span className="eyebrow">A PLACE THAT FEELS LIKE YOURS</span><h2>Stay a little <em>closer.</em></h2></div><p>Thoughtful island stays, with a warm Filipino welcome.<br />Rates are shown in Philippine pesos.</p></div>
            <div className="stay-grid">
              {stays.map((stay) => <article className="stay-card" key={stay.id}><div className="stay-image"><img src={stay.image} alt={stay.name} /><span className="stay-tag">{stay.tag}</span></div><div className="stay-info"><div><h3>{stay.name}</h3><p>{stay.detail}</p></div><div className="stay-rate"><strong>{formatPhp(stay.nightlyRatePhp)}</strong><span>/ night</span></div></div><button className="stay-select" onClick={() => { setBooking({ ...booking, stay: stay.name, checkin: '', checkout: '' }); document.querySelector('#booking')?.scrollIntoView({ behavior: 'smooth' }); }}>Explore this stay <Icon name="arrow" size={15} /></button></article>)}
            </div>
            {stays.length === 0 && <p className="empty-stays">Our stays are being refreshed. Please check back shortly.</p>}
          </div>
        </section>

        <section className="quote-band">
          <span className="quote-mark">“</span>
          <blockquote>For the first time in a long time,<br />we let the island set the pace.</blockquote>
          <p>MABUHAY SA PALAWAN &nbsp;·&nbsp; ISLAND TIME, YOUR WAY</p>
        </section>

        <section className="journal-section section-wrap" id="journal">
          <div className="section-heading"><div><span className="eyebrow">POSTCARDS FROM PALAWAN</span><h2>Notes from <em>the cove.</em></h2></div><a className="text-link journal-link" href="#updates">All the little things <Icon name="arrow" size={16} /></a></div>
          <div className="journal-grid" id="updates">
            {updates.slice(0, 3).map((update) => <article className="journal-card" key={update.id}><img src={update.image} alt="" /><span className="eyebrow">{update.category}</span><h3>{update.title}</h3><time>{update.date}</time></article>)}
          </div>
        </section>

      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home"><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
        <p>A softer kind of somewhere.</p>
        <span className="footer-location"><Icon name="pin" size={15} /> Palawan, Philippines</span>
        <a className="admin-footer-link" href="/admin">Admin</a>
        <span className="copyright">© 2026 Solara Cove</span>
      </footer>

      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button className="modal-close" aria-label="Close" onClick={closeModal}><Icon name="close" /></button>
        {modal === 'booking' && <>
          <span className="eyebrow">YOUR ISLAND STAY</span><h2 id="modal-title">A little closer<br />to <em>the water.</em></h2>
          <div className="modal-stay"><img src={selectedStay.image} alt="" /><div><strong>{selectedStay.name}</strong><span>{booking.guests} {booking.guests === '1' ? 'guest' : 'guests'} · {nights} {nights === 1 ? 'night' : 'nights'}</span></div></div>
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
          <span className="eyebrow">YOUR SOLARA ACCOUNT</span><h2 id="modal-title">{customer ? 'Welcome back.' : <>A little easier<br />next time.</>}</h2>
          {customer ? <>
            <p className="account-welcome">Signed in as <strong>{customer.name}</strong><br />{customer.email} · {customer.phone}</p>
            <h3 className="account-bookings-title">Your booking requests</h3>
            {customerBookings.length ? customerBookings.map((item) => <div className="account-booking-row" key={item.id}><strong>{item.stay}</strong><span>{item.checkin} to {item.checkout} · {item.status}</span>{Number.isFinite(item.estimatedTotalPhp) && <span>{formatPhp(item.estimatedTotalPhp)} estimated</span>}</div>) : <p className="demo-caption">Your requests will show here once you book a stay.</p>}
            <button className="button button-outline modal-action" type="button" onClick={logoutCustomer}>Sign out and continue as guest</button>
          </> : <>
            <div className="account-mode-switch"><button className={accountMode === 'login' ? 'active' : ''} type="button" onClick={() => { setAccountMode('login'); setNotice(''); }}>Sign in</button><button className={accountMode === 'signup' ? 'active' : ''} type="button" onClick={() => { setAccountMode('signup'); setNotice(''); }}>Create account</button></div>
            <form className="guest-details-form" onSubmit={submitAccount}>
              {accountMode === 'signup' && <>
                <label>Your name<input required autoComplete="name" maxLength="100" value={accountForm.name} onChange={(event) => setAccountForm({ ...accountForm, name: event.target.value })} /></label>
                <label>Phone number<input required type="tel" autoComplete="tel" maxLength="24" placeholder="+63 912 345 6789" value={accountForm.phone} onChange={(event) => setAccountForm({ ...accountForm, phone: event.target.value })} /></label>
              </>}
              <label>Email address<input required type="email" autoComplete="email" maxLength="254" value={accountForm.email} onChange={(event) => setAccountForm({ ...accountForm, email: event.target.value })} /></label>
              <label>Password<input required type="password" minLength="12" maxLength="128" autoComplete={accountMode === 'signup' ? 'new-password' : 'current-password'} value={accountForm.password} onChange={(event) => setAccountForm({ ...accountForm, password: event.target.value })} /></label>
              {notice && <p className="inline-notice" role="alert">{notice}</p>}
              <button className="button button-dark modal-action" type="submit" disabled={busy}>{busy ? 'Please wait…' : accountMode === 'signup' ? 'Create account' : 'Sign in'}</button>
              <p className="demo-caption">Prefer not to create an account? Close this window and book as a guest.</p>
            </form>
          </>}
        </>}
        {modal === 'confirmed' && confirmation && <div className="confirmed"><span className="confirmed-icon"><Icon name="check" size={27} /></span><span className="eyebrow">REQUEST RECEIVED</span><h2 id="modal-title">A little closer<br /><em>to your getaway.</em></h2><p>Your request is pending approval. We’ll contact you by email or phone once the resort reviews your dates. No payment is taken now.</p><div className="reference-number"><span>BOOKING REFERENCE</span><strong>{confirmation.bookingReference}</strong></div><button className="button button-dark modal-action" onClick={closeModal}>Back to the island</button></div>}
      </section></div>}
    </>
  );
}

createRoot(document.getElementById('root')).render(
  window.location.pathname.replace(/\/+$/, '') === '/admin' ? <AdminPage /> : <App />,
);
