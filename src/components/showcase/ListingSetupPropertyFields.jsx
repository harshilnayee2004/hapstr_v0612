import { useState } from 'react';
import { Upload, User } from 'lucide-react';
import AddressAutocompleteInput from '@/components/showcase/AddressAutocompleteInput';
import PropertyRecordsSuggestions from '@/components/showcase/PropertyRecordsSuggestions';
import usePropertyRecordsLookup from '@/hooks/usePropertyRecordsLookup';
import { AUTOFILL_FIELD_LABELS } from '@/lib/propertyRecords/formAutofill';
import PhotoGalleryEditor from '@/components/showcase/PhotoGalleryEditor';
import ListingSetupField from '@/components/showcase/ListingSetupField';
import { resolveListingAddressSelection } from '@/lib/addressSearch';
import { displayablePhotoUrl } from '@/lib/propertyPhotos';
import { listingFieldHints } from '@/lib/listingFormHints';

export default function ListingSetupPropertyFields({ form, set: setFormField, thumbnailPreview, coverPhotoError, handleCoverPhotoError, handleThumbnailChange, validAgentPhoto, parsedPhotos, addManualPhotos, removePhoto, updatePhotoRoom, updatePhotoCustomLabel, setPhotoAsCover, photoImportNotice, onAddressResolved, propertyRecordsEnabled = true }) {
  // Property records autofill: track which fields came from a record until the realtor edits them.
  const [autofilled, setAutofilled] = useState(() => new Set());
  const [recordNotice, setRecordNotice] = useState('');
  const set = (k, v) => {
    setFormField(k, v);
    if (k === 'address' && recordNotice) setRecordNotice('');
    if (autofilled.has(k)) setAutofilled((prev) => { const next = new Set(prev); next.delete(k); return next; });
  };
  const recordsQuery = [form.address, form.zip].map((v) => String(v || '').trim()).filter(Boolean).join(', ');
  const records = usePropertyRecordsLookup(recordsQuery, { enabled: propertyRecordsEnabled });
  /** @param {Record<string,string>} values @param {object} _record @param {{ sample?: boolean }} [meta] */
  const applyRecord = (values, _record, meta = {}) => {
    const sample = Boolean(meta.sample);
    const fields = Object.keys(values);
    fields.forEach((k) => setFormField(k, values[k]));
    setAutofilled(new Set(fields));
    const names = fields.filter((k) => !['lat', 'lng'].includes(k)).map((k) => AUTOFILL_FIELD_LABELS[k]);
    setRecordNotice(fields.length
      ? `${sample ? 'Sample data filled' : 'Filled from property records'}: ${names.join(', ') || 'map location'}. Review and edit before continuing.`
      : 'Your entries already match the property record. Nothing was changed.');
  };
  const isAutofilled = (name) => autofilled.has(name);
  const applyResolvedAddress = (resolved) => {
    if (!resolved) return;
    if (resolved.address) set('address', resolved.address);
    if (resolved.city) set('city', resolved.city);
    if (resolved.state) set('state', resolved.state);
    if (resolved.zip) set('zip', resolved.zip);
    if (Number.isFinite(resolved.lat)) set('lat', String(resolved.lat));
    if (Number.isFinite(resolved.lng)) set('lng', String(resolved.lng));
    onAddressResolved?.(resolved);
  };

  const handleAddressPick = async (item) => {
    if (!item) return;
    const resolved = await resolveListingAddressSelection(item);
    applyResolvedAddress(resolved);
  };

  const handleAddressBlur = async () => {
    const text = (form.address || '').trim();
    if (text.length < 4) return;
    const resolved = await resolveListingAddressSelection(text);
    applyResolvedAddress(resolved);
  };
  const previewSrc = displayablePhotoUrl(thumbnailPreview) || thumbnailPreview;
  // Gentle, non-blocking hints (never stop a publish).
  const hints = listingFieldHints(form);
  return <section className="space-y-3">
    <h3 className="font-heading font-bold text-foreground">Property information</h3>
    <p className="text-xs text-muted-foreground">Property title and address are required.</p>
    <div><p className="mb-1 text-xs font-medium text-muted-foreground">Cover photo</p>
      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-border bg-secondary/30 p-3">
        {previewSrc && !coverPhotoError ? <><img src={previewSrc} alt="Property cover" onError={handleCoverPhotoError} className="max-h-40 w-full object-contain" /><span className="text-xs text-primary">Change photo</span></> : <><Upload className="h-6 w-6 text-muted-foreground" /><span className="text-xs text-muted-foreground">Upload cover photo</span></>}
        <input aria-label="Upload cover photo" type="file" accept="image/*" className="sr-only" onChange={e => handleThumbnailChange(e.target.files?.[0])} />
      </label>
    </div>
    <ListingSetupField form={form} onChange={set} label="Property Title *" name="title" autofilled={isAutofilled('title')} placeholder="e.g. Luxury Penthouse Unit 4B" />
    <div>
      <p className="mb-1 text-xs font-medium text-muted-foreground">Address *</p>
      <AddressAutocompleteInput
        theme="light"
        googleOnly
        value={form.address}
        onChange={(value) => set('address', value)}
        onPick={handleAddressPick}
        onBlur={handleAddressBlur}
        placeholder="Search or paste an address…"
      />
      {propertyRecordsEnabled ? <PropertyRecordsSuggestions lookup={records} form={form} onApply={applyRecord} /> : null}
      {recordNotice ? <p role="status" className="mt-1.5 text-xs text-muted-foreground">{recordNotice}</p> : null}
    </div>
    <div className="flex gap-3">
      <ListingSetupField form={form} onChange={set} label="City" name="city" autofilled={isAutofilled('city')} placeholder="San Francisco" half />
      <ListingSetupField form={form} onChange={set} label="State" name="state" autofilled={isAutofilled('state')} placeholder="CA" half />
    </div>
    <ListingSetupField form={form} onChange={set} label="ZIP" name="zip" hint={hints.zip} autofilled={isAutofilled('zip')} placeholder="94116" />
    <label className="block text-xs font-medium text-muted-foreground">Description{isAutofilled('description') ? <span className="ml-1.5 font-normal text-primary">· Autofilled</span> : null}<textarea value={form.description} onChange={e => set('description', e.target.value)} placeholder="Describe the property…" rows={5} className="mt-1 w-full resize-none rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground" /></label>
    <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="Asking Price" name="price" hint={hints.price} autofilled={isAutofilled('price')} placeholder="$1,250,000" half /><ListingSetupField form={form} onChange={set} label="Beds" name="beds" hint={hints.beds} autofilled={isAutofilled('beds')} type="number" placeholder="3" half /></div>
    <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="Baths" name="baths" hint={hints.baths} autofilled={isAutofilled('baths')} type="number" placeholder="2" half /><ListingSetupField form={form} onChange={set} label="Sq Ft" name="sqft" hint={hints.sqft} autofilled={isAutofilled('sqft')} type="number" placeholder="1800" half /></div>
    <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="Property Type" name="property_type" autofilled={isAutofilled('property_type')} placeholder="Condo" half /><ListingSetupField form={form} onChange={set} label="Year Built" name="year_built" hint={hints.year_built} autofilled={isAutofilled('year_built')} type="number" placeholder="2016" half /></div>
    <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="HOA Fee" name="hoa_fee" autofilled={isAutofilled('hoa_fee')} placeholder="$889/mo" half /><ListingSetupField form={form} onChange={set} label="Est. Monthly Payment" name="estimated_monthly_payment" placeholder="Est. $3,449/mo" half /></div>
    <div className="space-y-2.5 rounded-xl border border-border bg-secondary/30 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><User className="h-4 w-4" />Listing agent</p>
      {validAgentPhoto && <div className="flex items-center gap-2"><img src={form.realtor_photo_url} alt="Agent" className="h-12 w-12 rounded-full object-cover" /><span className="text-xs text-muted-foreground">{form.realtor_name || 'Agent photo'}</span></div>}
      <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="Agent Name" name="realtor_name" placeholder="Jane Smith" half /><ListingSetupField form={form} onChange={set} label="Contact Number" name="realtor_phone" hint={hints.realtor_phone} placeholder="(415) 555-0182" half /></div>
      <div className="flex gap-3"><ListingSetupField form={form} onChange={set} label="Email" name="realtor_email" hint={hints.realtor_email} placeholder="jane@brokerage.com" half /><ListingSetupField form={form} onChange={set} label="License Info" name="realtor_license_info" placeholder="DRE #01234567" half /></div>
      <ListingSetupField form={form} onChange={set} label="Photo URL" name="realtor_photo_url" placeholder="https://…/agent.jpg" />
    </div>
    <PhotoGalleryEditor photos={parsedPhotos} coverUrl={thumbnailPreview} onAddPhotos={addManualPhotos} onRemove={removePhoto} onRoomChange={updatePhotoRoom} onCustomLabelChange={updatePhotoCustomLabel} onSetCover={setPhotoAsCover} />
    {photoImportNotice && <p role="status" className="rounded-lg border border-border p-3 text-xs text-muted-foreground">{photoImportNotice}</p>}
    {coverPhotoError && <p className="text-xs text-destructive">Cover photo could not load. Upload one manually.</p>}
  </section>;
}