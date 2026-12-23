import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import AdminPage from './Admin.jsx';
import BookingDialog from './booking/BookingDialog.jsx';
import BookingCalendar from './components/BookingCalendar.jsx';
import ContentDialog from './components/ContentDialog.jsx';
import Icon from './components/Icon.jsx';
import ImageWithFallback from './components/ImageWithFallback.jsx';
import NotificationCenter from './components/NotificationCenter.jsx';
import { apiRequest } from './api.js';
import { checkinTime, checkoutTime } from './bookingTimes.js';
import { defaultVillas, villasFromResponse } from './stays.js';
import './styles.css';

const originalUpdates = [
  {
    id: '1',
    category: 'A little island news',
    title: 'The island is at its loveliest right now',
    details: 'The sea is calm, the days are warm, and the cove is ready for a slower kind of escape.',
    date: 'December 12, 2026',
    image: 'https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '2',
    category: 'From our kitchen',
    title: 'A merienda by the shore',
    details: 'Join us for a relaxed afternoon of local snacks and something refreshing, served just steps from the water.',
    date: 'November 28, 2026',
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: '3',
    category: 'Good to know',
    title: 'A slower morning, the island way',
    details: 'Leave room in the morning for a long breakfast, a quiet swim, and whatever the island brings next.',
    date: 'November 04, 2026',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  },
];

const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

function loadLegacyFavoriteStayIds() {
  try {
    const savedIds = JSON.parse(window.localStorage.getItem('solara-favorite-stays') || '[]');
    return Array.isArray(savedIds)
      ? [...new Set(savedIds.filter((id) => typeof id === 'string'))]
      : [];
  } catch (error) {
    console.error('Could not migrate saved stays:', error);
    return [];
  }
}

function removeLegacyFavoriteStayIds() {
  try {
    window.localStorage.removeItem('solara-favorite-stays');
  } catch (error) {
    console.error('Could not remove migrated saved stays:', error);
  }
}

function App() {
  const [updates, setUpdates] = useState(originalUpdates);
  const [stays, setStays] = useState(defaultVillas);
  const [booking, setBooking] = useState({ checkin: '', checkout: '', guests: '2', stay: defaultVillas[0].name, name: '', email: '', phone: '' });
  const [modal, setModal] = useState('');
  const [contentSelection, setContentSelection] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [customerSessionState, setCustomerSessionState] = useState('checking');
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [adminSessionState, setAdminSessionState] = useState('checking');
  const [favoriteStayIds, setFavoriteStayIds] = useState([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [favoritesBusy, setFavoritesBusy] = useState(false);
  const [showSavedStays, setShowSavedStays] = useState(false);
  const [customerBookings, setCustomerBookings] = useState([]);
  const [returnToBooking, setReturnToBooking] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [availability, setAvailability] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [paymentDetails, setPaymentDetails] = useState({ paymentMethodId: '', paymentReference: '', paymentCompleted: false });
  const [paymentProofFile, setPaymentProofFileState] = useState(null);
  const [paymentProofId, setPaymentProofId] = useState('');
  const [busy, setBusy] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const refreshAdminSession = async () => {
      try {
        const result = await apiRequest('/api/admin/session');
        if (active) {
          setAdminAuthenticated(result.authenticated);
          setAdminSessionState('ready');
        }
      } catch (error) {
        if (active) {
          setAdminSessionState('error');
          console.error('Could not verify the admin session:', error);
        }
      }
    };
    const refreshCustomerSession = async () => {
      try {
        const result = await apiRequest('/api/customer/session');
        if (active) {
          setCustomer(result.authenticated ? result.customer : null);
          setCustomerSessionState('ready');
          if (result.authenticated) {
            setBooking((current) => ({ ...current, ...result.customer }));
          }
        }
      } catch (error) {
        if (active) {
          setCustomerSessionState('error');
          console.error('Could not verify the guest session:', error);
        }
      }
    };
    apiRequest('/api/updates').then(setUpdates).catch((error) => setNotice(error.message));
    apiRequest('/api/payment-methods').then((methods) => {
      setPaymentMethods(methods);
      setPaymentDetails((current) => ({
        ...current,
        paymentMethodId: current.paymentMethodId || methods[0]?.id || '',
      }));
    }).catch((error) => setNotice(error.message));
    apiRequest('/api/stays').then((result) => {
      const villas = villasFromResponse(result);
      setStays(villas);
      setBooking((current) => ({
        ...current,
        stay: villas.some((villa) => villa.name === current.stay) ? current.stay : villas[0]?.name || '',
      }));
    }).catch((error) => {
      setStays(defaultVillas);
      setNotice(error.message);
    });
    refreshAdminSession();
    refreshCustomerSession();
    window.addEventListener('focus', refreshAdminSession);
    window.addEventListener('focus', refreshCustomerSession);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshAdminSession);
      window.removeEventListener('focus', refreshCustomerSession);
    };
  }, []);

  useEffect(() => {
    if (customerSessionState !== 'ready') return undefined;

    let active = true;
    async function loadFavorites() {
      setFavoritesReady(false);
      try {
        const result = await apiRequest('/api/favorites');
        const legacyIds = loadLegacyFavoriteStayIds();
        const mergedIds = [...new Set([...result.stayIds, ...legacyIds])];
        const favorites = mergedIds.length === result.stayIds.length
          ? result
          : await apiRequest('/api/favorites', {
            method: 'PUT',
            body: JSON.stringify({ stayIds: mergedIds }),
          });
        removeLegacyFavoriteStayIds();
        if (active) {
          setFavoriteStayIds(favorites.stayIds);
          setFavoritesReady(true);
        }
      } catch (error) {
        if (active) setNotice(error.message);
      }
    }

    loadFavorites();
    return () => {
      active = false;
    };
  }, [customer?.id, customerSessionState]);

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
    if (modal !== 'account') return;

    let active = true;
    const refreshCustomerBookings = () => {
      apiRequest('/api/customer/bookings')
        .then((result) => {
          if (active) setCustomerBookings(result.bookings);
        })
        .catch((error) => {
          if (active) setNotice(error.message);
        });
    };
    refreshCustomerBookings();
    window.addEventListener('focus', refreshCustomerBookings);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshCustomerBookings);
    };
  }, [customer, modal]);

  const nights = useMemo(() => {
    if (!booking.checkin || !booking.checkout) return 0;
    const difference = (new Date(`${booking.checkout}T00:00:00`) - new Date(`${booking.checkin}T00:00:00`)) / 86400000;
    return Number.isFinite(difference) && difference > 0 ? difference : 0;
  }, [booking.checkin, booking.checkout]);
  const selectedStay = stays.find((stay) => stay.name === booking.stay) || stays[0];
  const selectedRate = selectedStay?.nightlyRatePhp || 0;
  const savedStayCount = stays.filter((stay) => favoriteStayIds.includes(stay.id)).length;
  const visibleStays = showSavedStays
    ? stays.filter((stay) => favoriteStayIds.includes(stay.id))
    : stays;

  async function toggleFavoriteStay(stayId) {
    const nextIds = favoriteStayIds.includes(stayId)
      ? favoriteStayIds.filter((id) => id !== stayId)
      : [...favoriteStayIds, stayId];
    setFavoritesBusy(true);
    try {
      const result = await apiRequest('/api/favorites', {
        method: 'PUT',
        body: JSON.stringify({ stayIds: nextIds }),
      });
      setFavoriteStayIds(result.stayIds);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setFavoritesBusy(false);
    }
  }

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
      if (!paymentProofFile) throw new Error('Upload a screenshot of your payment receipt before submitting.');
      let proofId = paymentProofId;
      if (!proofId) {
        const upload = await apiRequest('/api/payment-proofs', {
          method: 'POST',
          body: paymentProofFile,
          headers: { 'Content-Type': 'application/octet-stream' },
        });
        proofId = upload.proofId;
        setPaymentProofId(proofId);
      }
      const result = await apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ ...booking, ...paymentDetails, paymentProofId: proofId, guests: Number(booking.guests) }),
      });
      setConfirmation(result);
      setPaymentDetails((current) => ({ ...current, paymentReference: '', paymentCompleted: false }));
      setPaymentProofFileState(null);
      setPaymentProofId('');
      setModal('confirmed');
      setAvailability((current) => [...current, { checkin: booking.checkin, checkout: booking.checkout, status: 'pending' }]);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  function setPaymentProofFile(file) {
    setPaymentProofFileState(file);
    setPaymentProofId('');
  }

  function openAccount(fromBooking = false) {
    setReturnToBooking(fromBooking);
    setNotice('');
    setModal('account');
  }

  function handleGuestAuthenticated(authenticatedCustomer, mode) {
    setCustomer(authenticatedCustomer);
    setCustomerSessionState('ready');
    setBooking((current) => ({ ...current, ...authenticatedCustomer }));
    setNotice(mode === 'signup' ? 'Your guest account is ready.' : 'Welcome back.');
    setModal(returnToBooking ? 'booking' : '');
  }

  function handleAdminAuthenticated() {
    window.location.assign('/admin');
  }

  async function updateCustomerProfile(profile) {
    setProfileBusy(true);
    try {
      const result = await apiRequest('/api/customer/profile', {
        method: 'PATCH',
        body: JSON.stringify(profile),
      });
      setCustomer(result.customer);
      setCustomerSessionState('ready');
      setBooking((current) => ({ ...current, ...result.customer }));
      return result.customer;
    } finally {
      setProfileBusy(false);
    }
  }

  async function logoutCustomer() {
    try {
      await apiRequest('/api/customer/logout', { method: 'POST' });
      setCustomer(null);
      setCustomerSessionState('ready');
      setNotice('You have signed out. You can continue as a guest.');
      setModal('');
    } catch (error) {
      setNotice(error.message);
    }
  }

  function closeModal() {
    setModal('');
    setConfirmation(null);
  }

  function showContent(type, item) {
    setContentSelection({ type, item });
  }

  function chooseStay(stay) {
    setBooking((current) => ({ ...current, stay: stay.name, checkin: '', checkout: '' }));
    setContentSelection(null);
    document.querySelector('#booking')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <>
      <header className={`site-header${menuOpen ? ' nav-open' : ''}`}>
        <a className="brand" href="#home" aria-label="Solara Cove home" onClick={() => setMenuOpen(false)}><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
        <nav className="main-nav" id="primary-navigation" aria-label="Main navigation">
          <a href="#stay" onClick={() => setMenuOpen(false)}>The stay</a>
          <a href="#experience" onClick={() => setMenuOpen(false)}>Island life</a>
          <a href="#journal" onClick={() => setMenuOpen(false)}>Journal</a>
          <div className="header-account-group">
            {customer && <>
              <NotificationCenter endpoint="/api/customer/notifications" className="guest-notification-center" />
              <button className="header-session-status guest-account account-identity" type="button" title={`Open ${customer.name}'s guest account`} onClick={() => { setMenuOpen(false); openAccount(); }}>{customer.name} (Guest)</button>
              <button className="header-account header-signout" type="button" onClick={() => { setMenuOpen(false); logoutCustomer(); }}>Sign out</button>
            </>}
            {adminAuthenticated && <a className="header-session-status admin-account account-identity" href="/admin" target="_blank" rel="noopener noreferrer" title="Open the admin dashboard" onClick={() => setMenuOpen(false)}>Resort Admin (Admin)</a>}
            {!customer && !adminAuthenticated && <button className="header-account" type="button" onClick={() => { setMenuOpen(false); openAccount(); }}>Sign in</button>}
          </div>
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
          <ImageWithFallback className="hero-image" src="https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=2200&q=90" alt="Soft waves rolling onto a tropical island shore" />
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
          <BookingCalendar month={calendarMonth} reservations={availability} booking={booking} onMonthChange={setCalendarMonth} onDateSelect={selectCalendarDate} />
          <form className="booking-form" onSubmit={openBooking}>
            <label className="booking-field stay-field"><span>YOUR STAY</span><select aria-label="Choose your stay" disabled={!stays.length} value={booking.stay} onChange={(event) => setBooking({ ...booking, stay: event.target.value, checkin: '', checkout: '' })}>{stays.map((stay) => <option key={stay.id} value={stay.name}>{stay.name}</option>)}</select></label>
            <label className="booking-field"><span><Icon name="calendar" size={16} /> CHECK IN · {checkinTime}</span><input aria-label={`Check-in date, ${checkinTime}`} required type="date" min={new Date().toISOString().slice(0, 10)} value={booking.checkin} onChange={(event) => setBooking({ ...booking, checkin: event.target.value })} /></label>
            <label className="booking-field"><span><Icon name="calendar" size={16} /> CHECK OUT · {checkoutTime}</span><input aria-label={`Check-out date, ${checkoutTime}`} required type="date" min={booking.checkin || new Date().toISOString().slice(0, 10)} value={booking.checkout} onChange={(event) => setBooking({ ...booking, checkout: event.target.value })} /></label>
            <label className="booking-field guests-field"><span><Icon name="person" size={16} /> GUESTS</span><select aria-label="Number of guests" value={booking.guests} onChange={(event) => setBooking({ ...booking, guests: event.target.value })}><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4">4 guests</option><option value="5">5 guests</option><option value="6">6 guests</option></select></label>
            <button className="button button-dark booking-submit" type="submit" disabled={!selectedStay}>Request to book <Icon name="arrow" size={16} /></button>
            {notice && !modal && <p className="inline-notice" role="status">{notice}</p>}
          </form>
        </section>

        <section className="welcome section-wrap" id="experience">
          <div className="welcome-image-wrap"><ImageWithFallback src="https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1300&q=85" alt="A calm resort pool surrounded by palms" /><span className="image-note"><Icon name="leaf" size={17} /> Dahan-dahan · take it slow</span></div>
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
            <div className="stay-filter-row">
              <button className={`saved-stays-filter${showSavedStays ? ' active' : ''}`} type="button" aria-pressed={showSavedStays} onClick={() => setShowSavedStays((current) => !current)}>
                <Icon name="heart" size={15} /> {showSavedStays ? 'Show all stays' : `Saved stays (${savedStayCount})`}
              </button>
              <span>Saved stays are stored in the database and added to your account when you sign in.</span>
            </div>
            <div className="stay-grid">
              {visibleStays.map((stay) => <article className="stay-card" key={stay.id}>
                <div className="stay-image">
                  <button className="stay-details-trigger" type="button" aria-label={`View details for ${stay.name}`} onClick={() => showContent('stay', stay)}>
                    <ImageWithFallback src={stay.image} alt={stay.name} />
                  </button>
                  {stay.tag && <span className="stay-tag">{stay.tag}</span>}
                  {Array.isArray(stay.images) && stay.images.length > 1 && <span className="stay-photo-count">View {stay.images.length} photos</span>}
                  <button className={`saved-stay-toggle${favoriteStayIds.includes(stay.id) ? ' active' : ''}`} type="button" aria-label={`${favoriteStayIds.includes(stay.id) ? 'Remove' : 'Save'} ${stay.name} ${favoriteStayIds.includes(stay.id) ? 'from' : 'to'} saved stays`} aria-pressed={favoriteStayIds.includes(stay.id)} disabled={!favoritesReady || favoritesBusy} onClick={() => toggleFavoriteStay(stay.id)}>
                    <Icon name="heart" size={18} />
                  </button>
                </div>
                <div className="stay-info">
                  <div><h3><button className="stay-title-button" type="button" onClick={() => showContent('stay', stay)}>{stay.name}</button></h3>{stay.detail && <p>{stay.detail}</p>}</div>
                  <div className="stay-rate"><strong>{formatPhp(stay.nightlyRatePhp)}</strong><span>/ night</span></div>
                </div>
                <button className="stay-select" type="button" onClick={() => chooseStay(stay)}>Explore this stay <Icon name="arrow" size={15} /></button>
              </article>)}
            </div>
            {stays.length === 0
              ? <p className="empty-stays">Our stays are being refreshed. Please check back shortly.</p>
              : visibleStays.length === 0 && <p className="empty-stays">No saved stays yet. Tap the heart on a villa to save it here.</p>}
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
            {updates.slice(0, 3).map((update) => <article className="journal-card" key={update.id}>
              <button className="journal-image-trigger" type="button" aria-label={`Read ${update.title}`} onClick={() => showContent('update', update)}>
                <ImageWithFallback src={update.image} alt="" />
              </button>
              {update.category && <span className="eyebrow">{update.category}</span>}
              <h3><button className="journal-title-button" type="button" onClick={() => showContent('update', update)}>{update.title}</button></h3>
              <time>{update.date}</time>
            </article>)}
          </div>
        </section>

      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home"><span className="brand-mark">S</span><span>SOLARA <i>COVE</i></span></a>
        <p>A softer kind of somewhere.</p>
        <span className="footer-location"><Icon name="pin" size={15} /> Palawan, Philippines</span>
        <span className="copyright">© 2026 Solara Cove</span>
      </footer>

      <BookingDialog
        modal={modal}
        closeModal={closeModal}
        selectedStay={selectedStay}
        booking={booking}
        setBooking={setBooking}
        nights={nights}
        selectedRate={selectedRate}
        customer={customer}
        customerBookings={customerBookings}
        paymentMethods={paymentMethods}
        paymentDetails={paymentDetails}
        setPaymentDetails={setPaymentDetails}
        paymentProofFile={paymentProofFile}
        setPaymentProofFile={setPaymentProofFile}
        confirmation={confirmation}
        busy={busy}
        notice={notice}
        submitBooking={submitBooking}
        openAccount={openAccount}
        onGuestAuthenticated={handleGuestAuthenticated}
        onAdminAuthenticated={handleAdminAuthenticated}
        updateCustomerProfile={updateCustomerProfile}
        profileBusy={profileBusy}
        accountValues={{
          name: customer?.name || booking.name,
          email: customer?.email || booking.email,
          phone: customer?.phone || booking.phone,
        }}
      />
      <ContentDialog
        selection={contentSelection}
        onClose={() => setContentSelection(null)}
        onBookStay={chooseStay}
      />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  window.location.pathname.replace(/\/+$/, '') === '/admin' ? <AdminPage /> : <App />,
);
