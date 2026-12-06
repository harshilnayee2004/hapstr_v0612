import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Palette, Upload, Wand2, Loader2, Plus, X, Sparkles, Home } from 'lucide-react';
import { ROOM_OPTIONS } from '@/lib/roomLabels';

const ROOMS = ROOM_OPTIONS.filter((r) => r.attachment !== 'general').map((r) => r.label);

export default function DesignerPanel({ showcase, currentUser }) {
  const [ideas, setIdeas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ title: '', room: 'Kitchen', description: '', type: 'upload' });
  const [file, setFile] = useState(null);
  const [aiPrompt, setAiPrompt] = useState('');

  const load = async () => {
    const all = await base44.entities.DesignIdea.filter({ showcase_id: showcase.id }, '-created_date', 50);
    setIdeas(all);
    setLoading(false);
  };

  useEffect(() => { load(); }, [showcase.id]);

  const handleUpload = async () => {
    if (!file || !form.title) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    await base44.entities.DesignIdea.create({
      showcase_id: showcase.id,
      author_id: currentUser?.id || '',
      author_name: currentUser?.full_name || 'Designer',
      title: form.title,
      description: form.description,
      room: form.room,
      image_url: file_url,
      type: 'upload',
    });
    setUploading(false);
    setShowForm(false);
    setFile(null);
    setForm({ title: '', room: 'Kitchen', description: '', type: 'upload' });
    load();
  };

  const handleGenerate = async () => {
    if (!aiPrompt) return;
    setGenerating(true);
    try {
      const { url } = await base44.integrations.Core.GenerateImage({
        prompt: `Interior design concept for ${form.room} in a ${showcase.sqft ? showcase.sqft + ' sqft' : 'modern'} home. ${aiPrompt}. Photorealistic, professional interior photography, high quality.`,
      });
      await base44.entities.DesignIdea.create({
        showcase_id: showcase.id,
        author_id: currentUser?.id || '',
        author_name: currentUser?.full_name || 'Designer',
        title: `AI: ${aiPrompt.slice(0, 40)}`,
        description: aiPrompt,
        room: form.room,
        image_url: url,
        type: 'ai_generated',
        ai_prompt: aiPrompt,
      });
      // Track intent
      try {
        const leads = await base44.entities.BuyerLead.filter({ email: currentUser?.email });
        if (leads.length > 0) {
          const lead = leads[0];
          await base44.entities.BuyerLead.update(lead.id, {
            interior_design_sessions: (lead.interior_design_sessions || 0) + 1,
            buyer_intent_score: Math.min(100, (lead.buyer_intent_score || 50) + 10),
          });
        }
      } catch { /* ok */ }
      setAiPrompt('');
      setShowForm(false);
      load();
    } catch (e) {
      console.error(e);
    }
    setGenerating(false);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-purple-400" />
          <span className="font-semibold text-foreground text-sm">Design Ideas</span>
          <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full">{ideas.length}</span>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1 px-3 py-1.5 bg-purple-500 text-white rounded-xl text-xs font-semibold hover:bg-purple-400 transition-colors">
          <Plus className="w-3.5 h-3.5" /> Add Idea
        </button>
      </div>

      {showForm && (
        <div className="p-4 border-b border-border bg-secondary/50 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
              className="px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none">
              <option value="upload">Upload Image</option>
              <option value="ai_generated">AI Generate</option>
            </select>
            <select value={form.room} onChange={e => setForm(f => ({ ...f, room: e.target.value }))}
              className="px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none">
              {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          {form.type === 'upload' ? (
            <>
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Idea title *"
                className="w-full px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Description (optional)" rows={2}
                className="w-full px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none" />
              <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-muted-foreground" />
              <button onClick={handleUpload} disabled={!file || !form.title || uploading}
                className="w-full py-2.5 bg-primary text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</> : <><Upload className="w-4 h-4" /> Upload Design</>}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                <Wand2 className="w-4 h-4 text-purple-400 shrink-0" />
                <p className="text-xs text-purple-300">Describe what you'd like to see — AI will generate a design concept.</p>
              </div>
              <select value={form.room} onChange={e => setForm(f => ({ ...f, room: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none">
                {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <textarea value={aiPrompt} onChange={e => setAiPrompt(e.target.value)}
                placeholder={`e.g. "Scandinavian style with white walls, wooden floors, and natural light"`}
                rows={3} className="w-full px-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none" />
              <button onClick={handleGenerate} disabled={!aiPrompt || generating}
                className="w-full py-2.5 bg-purple-600 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:bg-purple-500">
                {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</> : <><Wand2 className="w-4 h-4" /> Generate AI Layout</>}
              </button>
            </>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : ideas.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Palette className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No design ideas yet.</p>
            <p className="text-xs opacity-60 mt-1">Upload inspiration or generate AI concepts.</p>
          </div>
        ) : (
          ideas.map(idea => (
            <div key={idea.id} className="bg-secondary border border-border/50 rounded-2xl overflow-hidden">
              {idea.image_url && <img src={idea.image_url} alt={idea.title} className="w-full h-40 object-cover" />}
              <div className="p-3">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h4 className="text-sm font-semibold text-foreground leading-tight">{idea.title}</h4>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 inline-flex items-center gap-1 ${idea.type === 'ai_generated' ? 'bg-purple-500/20 text-purple-400' : idea.author_name === 'MLS Import' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'}`}>
                    {idea.type === 'ai_generated' ? (
                      <><Sparkles className="w-3 h-3" /> AI</>
                    ) : idea.author_name === 'MLS Import' ? (
                      <><Home className="w-3 h-3" /> MLS</>
                    ) : (
                      <><Upload className="w-3 h-3" /> Upload</>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Home className="w-3 h-3" /> {idea.room}</span>
                  <span>·</span>
                  <span>{idea.author_name}</span>
                </div>
                {idea.description && <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{idea.description}</p>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}