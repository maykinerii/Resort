import React, { useEffect, useState } from 'react';

const maxProofSize = 5 * 1024 * 1024;
const supportedProofTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function PaymentProofInput({ file, onFileChange }) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(file);
    setPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [file]);

  function chooseFile(nextFile) {
    if (!nextFile) return;
    if (!supportedProofTypes.includes(nextFile.type)) {
      setError('Choose a JPG, PNG, or WebP payment screenshot.');
      onFileChange(null);
      return;
    }
    if (nextFile.size > maxProofSize) {
      setError('Choose a payment screenshot smaller than 5 MB.');
      onFileChange(null);
      return;
    }
    setError('');
    onFileChange(nextFile);
  }

  return <div className="payment-proof-field">
    <label htmlFor="payment-proof-upload">Payment proof screenshot</label>
    <input
      key={file?.name || 'empty'}
      id="payment-proof-upload"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      required={!file}
      onChange={(event) => {
        chooseFile(event.target.files[0]);
        event.target.value = '';
      }}
    />
    <span className="payment-proof-help">Upload your payment receipt screenshot · JPG, PNG, or WebP · up to 5 MB</span>
    {preview && <img className="payment-proof-preview" src={preview} alt="Selected payment proof preview" />}
    {file && <button className="text-button" type="button" onClick={() => { setError(''); onFileChange(null); }}>Remove screenshot</button>}
    {error && <p className="payment-proof-error" role="alert">{error}</p>}
  </div>;
}
