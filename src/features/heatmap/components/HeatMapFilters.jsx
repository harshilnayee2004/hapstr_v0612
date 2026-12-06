import { DATE_PRESETS } from '../types';

export default function HeatMapFilters({
  filters,
  onChange,
  meta = {},
  scope = 'admin',
  onExportCsv,
  onExportPdf,
}) {
  const cities = meta.cities || [];
  const propertyTypes = meta.property_types || [];
  const listings = meta.listings || [];
  const realtors = meta.realtors || [];

  return (
    <div className="rounded-xl border border-border/60 bg-card p-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {DATE_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => onChange({ datePreset: preset.value })}
            className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
              filters.datePreset === preset.value
                ? 'bg-primary/15 text-primary border-primary/30'
                : 'bg-secondary border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {filters.datePreset === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={filters.customFrom || ''}
            onChange={(e) => onChange({ customFrom: e.target.value })}
            className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
          />
          <input
            type="date"
            value={filters.customTo || ''}
            onChange={(e) => onChange({ customTo: e.target.value })}
            className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
          />
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        <select
          value={filters.city || ''}
          onChange={(e) => onChange({ city: e.target.value })}
          className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
        >
          <option value="">All cities</option>
          {cities.map((city) => <option key={city} value={city}>{city}</option>)}
        </select>
        <select
          value={filters.propertyType || ''}
          onChange={(e) => onChange({ propertyType: e.target.value })}
          className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
        >
          <option value="">All property types</option>
          {propertyTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select
          value={filters.listingId || ''}
          onChange={(e) => onChange({ listingId: e.target.value })}
          className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
        >
          <option value="">All listings</option>
          {listings.map((l) => <option key={l.id} value={l.id}>{l.city} · {l.property_type}</option>)}
        </select>
        {scope === 'admin' && (
          <select
            value={filters.realtorId || ''}
            onChange={(e) => onChange({ realtorId: e.target.value })}
            className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
          >
            <option value="">All realtors</option>
            {realtors.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        <input
          type="number"
          placeholder="Min price"
          value={filters.priceMin}
          onChange={(e) => onChange({ priceMin: e.target.value })}
          className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
        />
        <input
          type="number"
          placeholder="Max price"
          value={filters.priceMax}
          onChange={(e) => onChange({ priceMax: e.target.value })}
          className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
        />
      </div>

      <div className="flex flex-wrap gap-2 justify-end">
        <button type="button" onClick={onExportCsv} className="h-8 px-3 rounded-lg border border-border text-xs font-semibold hover:bg-secondary">
          Export CSV
        </button>
        <button type="button" onClick={onExportPdf} className="h-8 px-3 rounded-lg border border-border text-xs font-semibold hover:bg-secondary">
          Export PDF
        </button>
      </div>
    </div>
  );
}
