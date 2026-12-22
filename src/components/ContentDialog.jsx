import React, { useEffect, useState } from 'react';
import ImageWithFallback from './ImageWithFallback.jsx';

export default function ContentDialog({ selection, onClose, onBookStay }) {
  const [activeImage, setActiveImage] = useState('');

  useEffect(() => {
    if (!selection) return;
    const images = Array.isArray(selection.item.images) && selection.item.images.length
      ? selection.item.images
      : selection.item.image ? [selection.item.image] : [];
    setActiveImage(selection.item.image || images[0] || '');
  }, [selection]);

  if (!selection) return null;

  const isStay = selection.type === 'stay';
  const item = selection.item;
  const images = isStay
    ? [item.image].filter(Boolean)
    : Array.isArray(item.images) && item.images.length
      ? item.images
      : item.image ? [item.image] : [];

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="booking-modal content-dialog" role="dialog" aria-modal="true" aria-labelledby="content-dialog-title">
      <button className="modal-close" type="button" aria-label="Close details" onClick={onClose}>×</button>
      {(isStay || item.category) && <span className="eyebrow">{isStay ? 'A PLACE THAT FEELS LIKE YOURS' : item.category}</span>}
      <h2 id="content-dialog-title">{item.name || item.title}</h2>
      <div className="content-dialog-gallery">
        <ImageWithFallback className="content-dialog-image" src={activeImage || item.image} alt={isStay ? item.name : ''} />
        {!isStay && images.length > 1 && <div className="content-dialog-thumbnails" aria-label="Update photos">
          {images.map((image, index) => <button
            className={activeImage === image ? 'active' : ''}
            key={`${image}-${index}`}
            type="button"
            aria-label={`Show update photo ${index + 1}`}
            aria-pressed={activeImage === image}
            onClick={() => setActiveImage(image)}
          ><img src={image} alt="" /></button>)}
        </div>}
      </div>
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
