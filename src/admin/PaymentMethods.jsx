import React, { useEffect, useRef, useState } from 'react';
import { apiRequest, parseApiResponse } from '../api.js';

async function uploadQrImage(file) {
  const response = await fetch('/api/admin/payment-methods/qr-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const result = await parseApiResponse(response);
  return result.image;
}

export default function PaymentMethods({ methods, busy, perform }) {
  const [form, setForm] = useState({ name: '', accountName: '', accountNumber: '' });
  const [qrImage, setQrImage] = useState('');
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState('');
  const [editingId, setEditingId] = useState('');
  const qrFileInput = useRef(null);

  useEffect(() => {
    if (!qrFile) {
      setQrPreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(qrFile);
    setQrPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [qrFile]);

  function startEditing(method) {
    if (qrFileInput.current) qrFileInput.current.value = '';
    setEditingId(method.id);
    setForm({ name: method.name, accountName: method.accountName, accountNumber: method.accountNumber });
    setQrImage(method.qrImage);
    setQrFile(null);
  }

  function clearForm() {
    if (qrFileInput.current) qrFileInput.current.value = '';
    setEditingId('');
    setForm({ name: '', accountName: '', accountNumber: '' });
    setQrImage('');
    setQrFile(null);
  }

  async function submit(event) {
    event.preventDefault();
    const result = await perform(async () => {
      const image = qrFile ? await uploadQrImage(qrFile) : qrImage;
      return apiRequest(
        editingId ? `/api/admin/payment-methods/${editingId}` : '/api/admin/payment-methods',
        {
          method: editingId ? 'PUT' : 'POST',
          body: JSON.stringify({ ...form, qrImage: image }),
        },
      );
    }, editingId ? 'Payment method updated.' : 'Payment method added.');
    if (result) clearForm();
  }

  return <section className="admin-management-section">
    <h2>Payment methods</h2>
    <p>Add one or more bank or e-wallet QR options. Guests must complete a transfer and provide its transaction reference before submitting a booking request.</p>
    <form className="admin-form payment-method-form" onSubmit={submit}>
      <label>Bank or e-wallet name<input required maxLength="80" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="GCash, Maya, BDO…" /></label>
      <label>Account name<input required maxLength="120" value={form.accountName} onChange={(event) => setForm({ ...form, accountName: event.target.value })} /></label>
      <label>Account number<input required maxLength="80" value={form.accountNumber} onChange={(event) => setForm({ ...form, accountNumber: event.target.value })} /></label>
      <label>QR code image{(qrPreview || qrImage) && <img className="payment-qr-preview" src={qrPreview || qrImage} alt="Payment QR code preview" />}<input ref={qrFileInput} required={!qrImage} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setQrFile(event.target.files[0] || null)} /> <span className="optional">JPG, PNG, or WebP · up to 5 MB</span></label>
      <div className="admin-actions">
        <button className="button button-dark" type="submit" disabled={busy}>{editingId ? 'Save changes' : 'Add payment method'}</button>
        {editingId && <button className="button button-outline" type="button" onClick={clearForm}>Cancel</button>}
      </div>
    </form>
    <div className="payment-method-list">
      {methods.length === 0 && <p className="empty-admin">No payment methods configured yet.</p>}
      {methods.map((method) => <article className="payment-method-card" key={method.id}>
        <img src={method.qrImage} alt={`${method.name} QR code`} />
        <div><strong>{method.name}</strong><span>{method.accountName}</span><span>{method.accountNumber}</span></div>
        <div className="admin-actions">
          <button className="text-button" type="button" disabled={busy} onClick={() => startEditing(method)}>Edit</button>
          <button className="text-button" type="button" disabled={busy} onClick={() => perform(
            () => apiRequest(`/api/admin/payment-methods/${method.id}`, { method: 'DELETE' }),
            'Payment method removed.',
          )}>Delete</button>
        </div>
      </article>)}
    </div>
  </section>;
}
