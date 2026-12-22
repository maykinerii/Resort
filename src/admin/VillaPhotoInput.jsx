import React, { useEffect, useState } from 'react';
import ImageWithFallback from '../components/ImageWithFallback.jsx';

const maxPhotoSize = 5 * 1024 * 1024;
const supportedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function VillaPhotoInput({ image, file, onFileChange, onRemove }) {
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function selectPhoto(nextFile) {
    if (!nextFile) return;
    if (!supportedPhotoTypes.includes(nextFile.type)) {
      setError('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (nextFile.size > maxPhotoSize) {
      setError('Choose an image smaller than 5 MB.');
      return;
    }
    setError('');
    onFileChange(nextFile);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    selectPhoto(event.dataTransfer.files[0]);
  }

  return <div className="villa-photo-field">
    <span className="villa-photo-label">Villa photo <span className="optional">(optional)</span></span>
    <label
      className={`villa-photo-dropzone${dragging ? ' dragging' : ''}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          selectPhoto(event.target.files[0]);
          event.target.value = '';
        }}
      />
      {preview || image
        ? <ImageWithFallback className="villa-photo-preview" src={preview || image} alt="Villa photo preview" />
        : <span className="villa-photo-placeholder">Drop a photo here, or choose a file</span>}
      <span className="villa-photo-help">JPG, PNG, or WebP · up to 5 MB</span>
    </label>
    {error && <p className="villa-photo-error" role="alert">{error}</p>}
    {(file || image) && <button className="text-button villa-photo-remove" type="button" onClick={() => { setError(''); onRemove(); }}>Remove photo</button>}
  </div>;
}
