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

  return <article className="update-photo-card">
    <img src={preview} alt={`Update photo ${index + 1}`} />
    <label className="update-photo-choice">
      <input type="radio" name="update-thumbnail" checked={selected} onChange={() => onSelect(index)} />
      <span>{selected ? 'Displayed thumbnail' : 'Use as thumbnail'}</span>
    </label>
    <button className="text-button" type="button" onClick={() => onRemove(index)}>Remove photo</button>
  </article>;
}

export default function UpdatePhotoInput({ photos, thumbnailIndex, onPhotosChange, onThumbnailChange }) {
  const [error, setError] = useState('');

  function addPhotos(files) {
    const selected = Array.from(files);
    if (photos.length + selected.length > maxPhotos) {
      setError(`An update can have up to ${maxPhotos} photos.`);
      return;
    }
    const invalidType = selected.find((file) => !supportedPhotoTypes.includes(file.type));
    if (invalidType) {
      setError('Choose JPG, PNG, or WebP photos only.');
      return;
    }
    const oversized = selected.find((file) => file.size > maxPhotoSize);
    if (oversized) {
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
    onPhotosChange(photos.filter((_photo, photoIndex) => photoIndex !== index));
    if (index === thumbnailIndex) onThumbnailChange(Math.max(0, index - 1));
    else if (index < thumbnailIndex) onThumbnailChange(thumbnailIndex - 1);
    setError('');
  }

  return <div className="update-photo-field">
    <span className="update-photo-label">Update photos</span>
    <label className="update-photo-upload">
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
        addPhotos(event.target.files);
        event.target.value = '';
      }} />
      Add photos to this update
      <span>JPG, PNG, or WebP · up to 5 MB each · maximum {maxPhotos} photos</span>
    </label>
    {photos.length === 0 && <p className="update-photo-error">Upload at least one photo. Choose which photo appears on the update card.</p>}
    {error && <p className="update-photo-error" role="alert">{error}</p>}
    <div className="update-photo-grid">
      {photos.map((photo, index) => <PhotoPreview
        key={photo.id || photo.url}
        photo={photo}
        index={index}
        selected={thumbnailIndex === index}
        onSelect={onThumbnailChange}
        onRemove={removePhoto}
      />)}
    </div>
  </div>;
}
