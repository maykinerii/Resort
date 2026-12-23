import React, { useEffect, useState } from 'react';

const maxPhotoSize = 5 * 1024 * 1024;
const maxPhotos = 10;
const supportedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];

function PhotoPreview({ photo, index, selected, onSelect, onRemove }) {
  const [preview, setPreview] = useState(photo.url || '');

  useEffect(() => {
    if (!photo.file) {
      setPreview(photo.url || '');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(photo.file);
    setPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [photo.file, photo.url]);

  return <article className="villa-photo-card">
    <img src={preview} alt={`Villa photo ${index + 1}`} />
    <label className="villa-photo-choice">
      <input
        type="radio"
        name="villa-thumbnail"
        checked={selected}
        onChange={() => onSelect(index)}
      />
      <span>{selected ? 'Displayed on villa card' : 'Use on villa card'}</span>
    </label>
    <button className="text-button" type="button" onClick={() => onRemove(index)}>Remove photo</button>
  </article>;
}

export default function VillaPhotoInput({ photos, thumbnailIndex, onPhotosChange, onThumbnailChange }) {
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  function addPhotos(files) {
    const selected = Array.from(files);
    if (!selected.length) return;
    if (photos.length + selected.length > maxPhotos) {
      setError(`A villa can have up to ${maxPhotos} photos.`);
      return;
    }
    if (selected.some((file) => !supportedPhotoTypes.includes(file.type))) {
      setError('Choose JPG, PNG, or WebP photos only.');
      return;
    }
    if (selected.some((file) => file.size > maxPhotoSize)) {
      setError('Each photo must be 5 MB or smaller.');
      return;
    }
    setError('');
    onPhotosChange([...photos, ...selected.map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      file,
    }))]);
  }

  function removePhoto(index) {
    const remaining = photos.filter((_photo, photoIndex) => photoIndex !== index);
    onPhotosChange(remaining);
    if (index === thumbnailIndex) onThumbnailChange(Math.max(0, Math.min(index, remaining.length - 1)));
    else if (index < thumbnailIndex) onThumbnailChange(thumbnailIndex - 1);
    setError('');
  }

  return <div className="villa-photo-field">
    <span className="villa-photo-label">Villa photos <span className="optional">(optional)</span></span>
    <label
      className={`villa-photo-upload${dragging ? ' dragging' : ''}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        addPhotos(event.dataTransfer.files);
      }}
    >
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
        addPhotos(event.target.files);
        event.target.value = '';
      }} />
      Add photos of the villa, rooms, and amenities
      <span>JPG, PNG, or WebP · up to 5 MB each · maximum {maxPhotos} photos</span>
    </label>
    {error && <p className="villa-photo-error" role="alert">{error}</p>}
    {photos.length > 0 && <div className="villa-photo-grid">
      {photos.map((photo, index) => <PhotoPreview
        key={photo.id || photo.url}
        photo={photo}
        index={index}
        selected={thumbnailIndex === index}
        onSelect={onThumbnailChange}
        onRemove={removePhoto}
      />)}
    </div>}
  </div>;
}
