import React, { useState } from 'react';
import { apiRequest } from '../api.js';
import ImageWithFallback from '../components/ImageWithFallback.jsx';
import VillaPhotoInput from './VillaPhotoInput.jsx';

const emptyVillaForm = { name: '', detail: '', nightlyRatePhp: '', tag: '' };
const formatPhp = (amount) => new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
}).format(amount);

export default function VillaCollection({ villas, busy, perform }) {
  const [villaForm, setVillaForm] = useState(emptyVillaForm);
  const [villaPhotos, setVillaPhotos] = useState([]);
  const [thumbnailIndex, setThumbnailIndex] = useState(0);
  const [editingVillaId, setEditingVillaId] = useState('');

  function resetForm() {
    setVillaForm(emptyVillaForm);
    setVillaPhotos([]);
    setThumbnailIndex(0);
    setEditingVillaId('');
  }

  async function submitVilla(event) {
    event.preventDefault();
    const result = await perform(async () => {
      const images = await Promise.all(villaPhotos.map(async (photo) => {
        if (!photo.file) return photo.url;
        const upload = await apiRequest('/api/admin/villas/image', {
          method: 'POST',
          body: photo.file,
          headers: { 'Content-Type': 'application/octet-stream' },
        });
        return upload.image;
      }));
      return apiRequest(
        editingVillaId ? `/api/admin/villas/${editingVillaId}` : '/api/admin/villas',
        {
          method: editingVillaId ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...villaForm,
            images,
            image: images[thumbnailIndex] || images[0] || '',
            nightlyRatePhp: Number(villaForm.nightlyRatePhp),
          }),
        },
      );
    }, editingVillaId ? 'Villa details saved.' : 'Villa added to the collection.');
    if (result) resetForm();
  }

  function editVilla(villa) {
    setEditingVillaId(villa.id);
    const images = Array.isArray(villa.images) && villa.images.length
      ? villa.images
      : villa.image ? [villa.image] : [];
    setVillaPhotos(images.map((url, index) => ({ id: `existing-${index}-${url}`, url })));
    const selectedThumbnail = images.indexOf(villa.image);
    setThumbnailIndex(selectedThumbnail >= 0 ? selectedThumbnail : 0);
    setVillaForm({
      name: villa.name,
      detail: villa.detail || '',
      nightlyRatePhp: villa.nightlyRatePhp,
      tag: villa.tag || '',
    });
    document.querySelector('#villa-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function deleteVilla(villa) {
    if (!window.confirm(`Remove ${villa.name} from the villa collection? Existing bookings will remain in the records.`)) return;
    const result = await perform(
      () => apiRequest(`/api/admin/villas/${villa.id}`, { method: 'DELETE' }),
      `${villa.name} removed.`,
    );
    if (result && editingVillaId === villa.id) resetForm();
  }

  return <section className="admin-management-section">
    <div className="admin-section-heading">
      <div><span className="eyebrow">YOUR STAYS</span><h2>Villa collection</h2></div>
      <span className="admin-item-count">{villas.length} {villas.length === 1 ? 'villa' : 'villas'}</span>
    </div>
    <p>Add a new place to stay or refresh the details and nightly rate guests see.</p>
    <form id="villa-form" className="admin-form admin-villa-form" onSubmit={submitVilla}>
      <label>Villa name<input required minLength="2" maxLength="100" value={villaForm.name} onChange={(event) => setVillaForm({ ...villaForm, name: event.target.value })} placeholder="e.g. The Coral Cottage" /></label>
      <label>Short description <span className="optional">(optional)</span><input maxLength="300" value={villaForm.detail} onChange={(event) => setVillaForm({ ...villaForm, detail: event.target.value })} placeholder="What makes this stay special?" /></label>
      <label>Nightly rate · PHP<input required type="number" min="1" max="10000000" step="1" value={villaForm.nightlyRatePhp} onChange={(event) => setVillaForm({ ...villaForm, nightlyRatePhp: event.target.value })} placeholder="5000" /></label>
      <VillaPhotoInput
        photos={villaPhotos}
        thumbnailIndex={thumbnailIndex}
        onPhotosChange={setVillaPhotos}
        onThumbnailChange={setThumbnailIndex}
      />
      <label>Small badge <span className="optional">(optional)</span><input maxLength="100" value={villaForm.tag} onChange={(event) => setVillaForm({ ...villaForm, tag: event.target.value })} placeholder="A little more private" /></label>
      <div className="admin-actions admin-villa-form-actions">
        <button className="button button-dark" type="submit" disabled={busy}>{editingVillaId ? 'Save villa details' : 'Add villa'}</button>
        {editingVillaId && <button className="button button-outline" type="button" onClick={resetForm}>Cancel</button>}
      </div>
    </form>
    <div className="admin-villa-list">
      {villas.length === 0 && <p className="empty-admin">No villas yet. Add your first stay using the form above.</p>}
      {villas.map((villa) => <article className="admin-villa-card" key={villa.id}>
        <ImageWithFallback src={villa.image} alt="" />
        <div className="admin-villa-copy">
          {villa.tag && <span className="eyebrow">{villa.tag}</span>}
          <h3>{villa.name}</h3>
          {villa.detail && <p>{villa.detail}</p>}
          <strong>{formatPhp(villa.nightlyRatePhp)} <span>/ night</span></strong>
        </div>
        <div className="admin-actions">
          <button className="button button-outline" type="button" disabled={busy} onClick={() => editVilla(villa)}>Edit</button>
          <button className="button button-danger" type="button" disabled={busy} onClick={() => deleteVilla(villa)}>Delete</button>
        </div>
      </article>)}
    </div>
  </section>;
}
