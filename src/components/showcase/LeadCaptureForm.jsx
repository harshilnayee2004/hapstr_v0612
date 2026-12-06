import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import { detectTrafficSource } from '@/lib/trafficSource';
import { detectVisitorGeo } from '@/lib/visitorGeo';
import { Check, Loader2, Home } from 'lucide-react';

export default function LeadCaptureForm({ showcase, platformSource }) {
  const [form, setForm] = useState({ visitor_name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email && !form.phone) return;
    setSubmitting(true);

    const traffic = detectTrafficSource();
    const geo = detectVisitorGeo();

    await base44.entities.ShowcaseLead.create({
      showcase_id: showcase.id,
      showcase_title: showcase.title,
      visitor_name: form.visitor_name,
      email: form.email,
      phone: form.phone,
      message: form.message,
      platform_source: platformSource || traffic.normalizedSource || 'direct',
      referrer: traffic.rawReferrer || document.referrer || '',
      utm_source: traffic.utmSource || undefined,
      utm_medium: traffic.utmMedium || undefined,
      utm_campaign: traffic.utmCampaign || undefined,
      visitor_country: geo.country !== 'Unknown' ? geo.country : undefined,
      visitor_region: geo.state || undefined,
      visitor_timezone: geo.timezone || undefined,
      device_type: traffic.deviceType,
      browser_type: traffic.browserType,
      viewed_at: new Date().toISOString(),
      converted: true,
    });

    // Also increment view count on showcase
    await base44.entities.Showcase.update(showcase.id, {
      view_count: (showcase.view_count || 0) + 1,
    });

    track('lead_captured', {
      showcase_id: showcase.id,
      platform_source: platformSource || 'direct',
      converted: true,
      country: geo.country,
      traffic_source: traffic.normalizedSource,
    });

    setSubmitting(false);
    setDone(true);
  };

  if (done) {
    return (
      <div className="text-center py-6 px-4">
        <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
          <Check className="w-6 h-6 text-emerald-400" />
        </div>
        <h3 className="font-display font-bold text-foreground">You're on the list!</h3>
        <p className="text-sm text-muted-foreground mt-1">The agent will be in touch with you shortly.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/20 flex items-center justify-center">
          <Home className="w-4 h-4 text-primary" />
        </div>
        <div>
          <p className="text-sm font-bold text-foreground">Interested in this property?</p>
          <p className="text-xs text-muted-foreground">Leave your info — the agent will reach out</p>
        </div>
      </div>

      <input value={form.visitor_name} onChange={e => set('visitor_name', e.target.value)} placeholder="Your name"
        className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary" />
      <input value={form.email} onChange={e => set('email', e.target.value)} type="email" placeholder="Email address *"
        className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary" />
      <input value={form.phone} onChange={e => set('phone', e.target.value)} type="tel" placeholder="Phone (optional)"
        className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary" />
      <textarea value={form.message} onChange={e => set('message', e.target.value)} placeholder="Any questions? (optional)" rows={2}
        className="w-full px-3 py-2.5 text-sm bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary resize-none" />

      <button type="submit" disabled={submitting || (!form.email && !form.phone)}
        className="w-full py-3 bg-primary text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary/90 disabled:opacity-50 transition-colors">
        {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Sending...</> : "I'm Interested — Contact Me"}
      </button>
    </form>
  );
}