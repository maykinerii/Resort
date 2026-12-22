import React from 'react';
import ImageWithFallback from './ImageWithFallback.jsx';

export default function ContentDialog({ selection, onClose, onBookStay }) {
  if (!selection) return null;

  const isStay = selection.type === 'stay';
  const item = selection.item;

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="booking-modal content-dialog" role="dialog" aria-modal="true" aria-labelledby="content-dialog-title">
      <button className="modal-close" type="button" aria-label="Close details" onClick={onClose}>×</button>
      <span className="eyebrow">{isStay ? 'A PLACE THAT FEELS LIKE YOURS' : item.category}</span>
      <h2 id="content-dialog-title">{item.name || item.title}</h2>
      <ImageWithFallback className="content-dialog-image" src={item.image} alt={isStay ? item.name : ''} />
      {isStay ? <>
        {item.tag && <span className="content-dialog-badge">{item.tag}</span>}
        {item.detail
          ? <p className="content-dialog-copy">{item.detail}</p>
          : <p className="content-dialog-copy">A thoughtful island stay, with a warm Filipino welcome.</p>}
        <div className="content-dialog-rate"><span>Nightly rate</span><strong>{new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(item.nightlyRatePhp)}</strong></div>
        <button className="button button-dark modal-action" type="button" onClick={() => onBookStay(item)}>Choose this stay</button>
      </> : <>
        <time className="content-dialog-date">{item.date}</time>
        <p className="content-dialog-copy">{item.details || 'The resort has not added more details to this update yet.'}</p>
      </>}
    </section>
  </div>;
}
