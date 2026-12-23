import React, { useEffect, useState } from 'react';
import ImageWithFallback from './ImageWithFallback.jsx';

function getItemImages(item) {
  const images = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  return images.length ? images : item.image ? [item.image] : [];
}

export default function ContentDialog({ selection, onClose, onBookStay }) {
  const [activeImage, setActiveImage] = useState('');

  useEffect(() => {
    if (!selection) return;
    const images = getItemImages(selection.item);
    setActiveImage(selection.item.image || images[0] || '');
  }, [selection]);

  if (!selection) return null;

  const isStay = selection.type === 'stay';
  const item = selection.item;
  const images = getItemImages(item);

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="booking-modal content-dialog" role="dialog" aria-modal="true" aria-labelledby="content-dialog-title">
      <button className="modal-close" type="button" aria-label="Close details" onClick={onClose}>×</button>
      {(isStay || item.category) && <span className="eyebrow">{isStay ? 'A PLACE THAT FEELS LIKE YOURS' : item.category}</span>}
      <h2 id="content-dialog-title">{item.name || item.title}</h2>
      <div className="content-dialog-gallery">
        <ImageWithFallback className="content-dialog-image" src={activeImage || item.image} alt={isStay ? item.name : ''} />
        {images.length > 1 && <div className="content-dialog-thumbnails" aria-label={isStay ? 'Villa photos' : 'Update photos'}>
          {images.map((image, index) => <button
            className={activeImage === image ? 'active' : ''}
            key={`${image}-${index}`}
            type="button"
            aria-label={`Show ${isStay ? 'villa' : 'update'} photo ${index + 1}`}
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
