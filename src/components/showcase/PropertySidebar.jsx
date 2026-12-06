import { useState } from 'react';
import {
  Plus, Eye, Users, Search, Layers, TrendingUp, Share2, UserCheck, Trash2, Pencil, MapPin,
  Link2, Globe, Mail, MessageCircle, Briefcase,
} from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function PropertySidebar({ showcases = [], selectedId, onSelect, onUpload, onEdit, onEditPosition, isLoading }) {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const queryClient = useQueryClient();

  const handleDelete = async (e, sc) => {
    e.stopPropagation();
    if (!confirm(`Delete "${sc.title}"?`)) return;
    setDeletingId(sc.id);
    await base44.entities.Showcase.delete(sc.id);
    queryClient.invalidateQueries({ queryKey: ['showcases'] });
    setDeletingId(null);
  };

  const { data: recentLeads = [] } = useQuery({
    queryKey: ['showcase-leads-recent'],
    queryFn: () => base44.entities.ShowcaseLead.list('-created_date', 10),
    refetchInterval: 30000,
  });

  // Per-listing engagement stats
  const { data: allBuyerLeads = [] } = useQuery({
    queryKey: ['all-buyer-leads-sidebar'],
    queryFn: () => base44.entities.BuyerLead.list('-created_date', 200),
    refetchInterval: 60000,
  });

  const filtered = showcases.filter(s =>
    !search || s.title?.toLowerCase().includes(search.toLowerCase()) || s.address?.toLowerCase().includes(search.toLowerCase())
  );

  const totalViews = showcases.reduce((s, sc) => s + (sc.view_count || 0), 0);

  const sourceIcon = (src) => {
    const cls = 'w-3.5 h-3.5 text-muted-foreground shrink-0';
    if (!src) return <Link2 className={cls} aria-hidden />;
    if (src.includes('facebook')) return <span className="text-[10px] font-bold text-muted-foreground w-3.5 text-center" aria-hidden>fb</span>;
    if (src.includes('twitter') || src.includes('x.com')) return <span className="text-[10px] font-bold text-muted-foreground w-3.5 text-center" aria-hidden>X</span>;
    if (src.includes('whatsapp')) return <MessageCircle className={cls} aria-hidden />;
    if (src.includes('linkedin')) return <Briefcase className={cls} aria-hidden />;
    if (src.includes('email')) return <Mail className={cls} aria-hidden />;
    return <Globe className={cls} aria-hidden />;
  };

  return (
    // Daisy fix: on phones this list sits under the 3D view as a sheet instead of a clipped side panel.
    <div className="flex flex-col flex-shrink-0 bg-sidebar border-sidebar-border max-md:order-2 max-md:h-[42%] max-md:w-full max-md:rounded-t-2xl max-md:border-t md:h-full md:w-72 md:border-r">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center justify-between mb-3">
          <h1 className="font-display font-bold text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            3D Showcase
          </h1>
          <button onClick={onUpload}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Upload
          </button>
        </div>
        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: Layers, label: 'Listed', val: showcases.length },
            { icon: Eye, label: 'Views', val: totalViews },
            { icon: Users, label: 'Leads', val: recentLeads.length },
          ].map(({ icon: Icon, label, val }) => (
            <div key={label} className="bg-card/50 rounded-lg p-2 text-center">
              <p className="text-sm font-bold text-foreground tabular-nums">{val}</p>
              <p className="text-[10px] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-sidebar-border/50">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search properties..."
            className="w-full pl-7 pr-3 py-1.5 text-xs bg-secondary border border-border/50 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
        </div>
      </div>

      {/* Properties list */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-2">Properties ({filtered.length})</p>
          {isLoading ? (
            Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-16 bg-card/50 rounded-lg mb-2 animate-pulse" />
            ))
          ) : filtered.length === 0 ? (
            <div className="text-center py-8">
              <Layers className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">No showcases yet</p>
              <button onClick={onUpload} className="text-xs text-primary mt-1 hover:underline">Upload first property</button>
            </div>
          ) : (
            filtered.map(sc => {
              const selected = sc.id === selectedId;
              return (
                <button key={sc.id} onClick={() => onSelect(sc)}
                  className={`w-full text-left p-2.5 rounded-xl mb-1.5 transition-all border ${selected ? 'bg-primary/15 border-primary/30' : 'bg-card/30 border-transparent hover:bg-card/60 hover:border-border/50'}`}>
                  <div className="flex items-start gap-2">
                    <div className={`w-8 h-8 rounded-lg shrink-0 overflow-hidden ${selected ? 'bg-primary/20' : 'bg-secondary'}`}>
                      {sc.thumbnail_url ? (
                        <img src={sc.thumbnail_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-1">
                          <HapstrLogo height={16} variant="ink" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{sc.title}</p>
                      {sc.price && <p className="text-xs text-primary font-bold">{sc.price}</p>}
                      {sc.address && <p className="text-[10px] text-muted-foreground truncate">{sc.address}</p>}
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                          <Eye className="w-2.5 h-2.5" />{sc.view_count || 0}
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] text-blue-400" title="Realtor shares">
                          <Share2 className="w-2.5 h-2.5" />{sc.realtor_share_count || 0}
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] text-emerald-400" title="Buyer shares">
                          <UserCheck className="w-2.5 h-2.5" />{sc.buyer_share_count || 0}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${sc.status === 'active' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                          {sc.status}
                        </span>
                      </div>

                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={(e) => { e.stopPropagation(); onEdit?.(sc); }}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                        title="Edit listing info"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {sc.lat && sc.lng && sc.model_url && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onSelect(sc); onEditPosition?.(sc); }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                          title="Open 3D map placement"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDelete(e, sc)}
                        disabled={deletingId === sc.id}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50"
                        title="Delete listing"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Live Lead Feed */}
        {recentLeads.length > 0 && (
          <div className="px-3 py-2 border-t border-sidebar-border/50">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              Live Lead Feed
            </p>
            <div className="space-y-1.5">
              {recentLeads.slice(0, 5).map(lead => (
                <div key={lead.id} className="flex items-center gap-2 p-2 rounded-lg bg-card/30 hover:bg-card/50 transition-colors">
                  {sourceIcon(lead.platform_source)}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{lead.visitor_name || 'Anonymous'}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{lead.showcase_title || 'Unknown property'}</p>
                  </div>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}