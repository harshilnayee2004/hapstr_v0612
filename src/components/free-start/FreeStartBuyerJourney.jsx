import {
  ArrowRight, Box, LayoutGrid, Map as MapIcon, MessageSquare, Users, Pin,
  MessagesSquare, BarChart3, UserCheck, AlertTriangle, ListChecks, Clock,
  Activity, Home, Instagram, Facebook, MessageCircle, Mail, Music2, Images, Share2, Eye, FileCheck2, Link2, Shield, StickyNote,
  ShieldCheck, TrendingUp, Calendar, ChevronDown, Heart, MoreHorizontal } from
'lucide-react';
import ShareChannelIcons from '@/components/free-start/ShareChannelIcons';

const NAVY = '#1a1a1a';
const BLUE = '#2563eb';
const CARD_BG = '#f0f4ff';
const SECTION_BG = '#ffffff';

const HOME_IMG =
'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80';

const STEP1_IMG =
'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/926473e3c_generated_image.png';

// Reference workspace mockup: 3D isometric house with chat bubbles + control panel baked in.
const WORKSPACE_IMG =
'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/4be78096f_generated_image.png';

/* ---------- shared pieces ---------- */
function StepCard({ n, title, children }) {
  return (
    <div className="flex flex-col rounded-2xl p-3 h-full" style={{ background: CARD_BG }}>
      <div className="flex items-center gap-3 mb-2">
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
          style={{ background: BLUE }}>
          
          {n}
        </span>
        <h3 className="text-[15px] md:text-base font-bold leading-tight" style={{ color: NAVY }}>
          {title}
        </h3>
      </div>
      <div className="flex-1 flex flex-col">{children}</div>
    </div>);

}

function FeatureRow({ items }) {
  return (
    <div className="mt-4 space-y-2">
      {items.map(({ icon: Icon, label }) =>
      <div key={label} className="flex items-center gap-2.5 text-xs" style={{ color: NAVY }}>
          <span
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-white"
          style={{ border: '1px solid #dce3f5' }}>
          
            <Icon className="w-3.5 h-3.5" style={{ color: BLUE }} />
          </span>
          <span className="font-medium leading-snug">{label}</span>
        </div>
      )}
    </div>);

}

function ArrowBetween() {
  return (
    <div className="hidden md:flex items-center justify-center w-12 h-12 shrink-0 self-center rounded-full shadow-md" style={{ background: BLUE }} aria-hidden>
      <ArrowRight className="w-7 h-7 text-white" strokeWidth={3} />
    </div>);

}

/* ---------- Step 1: Workspace Created & Shared ---------- */
function HouseVisual({ variant = 'clean' }) {
  // variant === 'clean' → bare 3D house (Step 1)
  // variant === 'discussion' → the full workspace mockup with pins & chat bubbles baked in (Step 2)
  const src = variant === 'discussion' ? WORKSPACE_IMG : STEP1_IMG;
  return (
    <div className="overflow-hidden rounded-xl border bg-white shadow-sm" style={{ borderColor: '#dce3f5' }}>
      <div className="relative h-[50vh] md:h-[60vh] min-h-[340px]">
        <img src={src} alt="3D property workspace" className="w-full h-full object-cover" />
      </div>
      {variant === 'clean' &&
      <div className="flex items-stretch text-[11px] font-semibold" style={{ color: NAVY }}>
          <div className="flex-1 flex items-center justify-center gap-1 py-2"><Box className="w-3.5 h-3.5" style={{ color: BLUE }} />3D View</div>
          <div className="flex-1 flex items-center justify-center gap-1 py-2" style={{ borderLeft: '1px solid #dce3f5', borderRight: '1px solid #dce3f5' }}>
            <LayoutGrid className="w-3.5 h-3.5" style={{ color: BLUE }} />2D Floor Plan
          </div>
          <div className="flex-1 flex items-center justify-center gap-1 py-2"><MapIcon className="w-3.5 h-3.5" style={{ color: BLUE }} />Street View</div>
        </div>
      }
    </div>);

}

function StepOne() {
  return (
    <StepCard n={1} title="Workspace Created & Shared">
      <p className="text-xs mb-3" style={{ color: '#6b7280' }}>
        A clean 3D workspace of the property is ready to explore.
      </p>
      <HouseVisual />
      <FeatureRow items={[
      { icon: Link2, label: 'Create Workspace in Minutes' },
      { icon: Images, label: 'Photos or 3D File — Onboard Anyone' },
      { icon: Share2, label: 'Share with Buyers Easily' },
      { icon: Shield, label: 'Before or After Engagement' }]
      } />
      <ShareChannelIcons />
    </StepCard>);

}

/* ---------- Step 2: Buyers Invite, Pin & Discuss ---------- */
function Bubble({ role, time, text, side = 'left' }) {
  const colors = {
    Wife: '#ec4899',
    Contractor: '#8b5cf6',
    Husband: '#2563eb',
    Realtor: '#0ea5e9'
  };
  const c = colors[role] || BLUE;
  return (
    <div className={`max-w-[80%] rounded-xl px-2.5 py-1.5 text-[10px] leading-snug shadow-sm bg-white ${side === 'right' ? 'ml-auto' : ''}`}>
      <div className="flex items-center gap-1.5 mb-0.5">
        <span className="font-bold" style={{ color: c }}>{role}</span>
        <span className="text-[9px] text-gray-400">{time}</span>
      </div>
      <p style={{ color: NAVY }}>{text}</p>
    </div>);

}

function StepTwo() {
  return (
    <StepCard n={2} title="Buyers Invite, Pin & Discuss">
      <p className="text-xs mb-3" style={{ color: '#6b7280' }}>
        Buyers, family, and contractors collaborate with pins, notes, and discussions.
      </p>
      <HouseVisual variant="discussion" />
      <FeatureRow items={[
      { icon: Users, label: 'Invite Anyone (Family, Contractors)' },
      { icon: StickyNote, label: 'Pin & Comment What Matters' },
      { icon: MessageSquare, label: 'Discuss in Context' },
      { icon: ShieldCheck, label: 'All in One Place & Organized' }]
      } />
    </StepCard>);

}

/* ---------- Step 3: Realtor Dashboard ---------- */
function DashCard({ letter, icon: Icon, title, children }) {
  return (
    <div className="rounded-lg bg-white p-2" style={{ border: '1px solid #e2e8f5' }}>
      <div className="flex items-center gap-1.5 mb-1">
        <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0" style={{ background: BLUE }}>{letter}</span>
        <Icon className="w-3 h-3 shrink-0" style={{ color: BLUE }} />
        <p className="text-[10px] font-bold leading-tight" style={{ color: NAVY }}>{title}</p>
      </div>
      <div className="space-y-0.5 pl-1">{children}</div>
    </div>);

}

function StepThree() {
  return (
    <StepCard n={3} title="Realtor Dashboard: Know What Matters">
      <p className="text-xs mb-3" style={{ color: '#6b7280' }}>
        AI-powered insights to guide you and keep you involved at every step.
      </p>

      {/* traffic-source mini dashboard — how people discover this property */}
      <div className="rounded-xl bg-white shadow-sm overflow-hidden mb-2.5" style={{ border: '1px solid #e2e8f5' }}>
        <div className="flex items-center justify-between px-2.5 py-1.5" style={{ borderBottom: '1px solid #e2e8f5', background: '#f8faff' }}>
          <p className="text-[10px] font-bold flex items-center gap-1" style={{ color: NAVY }}>
            <Eye className="w-3 h-3" style={{ color: BLUE }} /> How People Look at This Property
          </p>
          <span className="text-[8.5px] font-medium text-gray-500">1,240 views · last 7 days</span>
        </div>
        <div className="p-2 space-y-1.5">
          {[
          { icon: Instagram, label: 'Instagram', count: 480, pct: 39, color: '#dc2743' },
          { icon: Facebook, label: 'Facebook', count: 320, pct: 26, color: '#1877F2' },
          { icon: Music2, label: 'TikTok', count: 200, pct: 16, color: '#010101' },
          { icon: MessageCircle, label: 'WhatsApp', count: 140, pct: 11, color: '#25D366' },
          { icon: Mail, label: 'Email', count: 60, pct: 5, color: '#5b5bd6' },
          { icon: Link2, label: 'Direct Link', count: 40, pct: 3, color: '#64748b' }].
          map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: c.color }}>
                  <Icon className="w-2.5 h-2.5" />
                </span>
                <span className="text-[9px] font-semibold w-14 shrink-0" style={{ color: NAVY }}>{c.label}</span>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#eef2ff' }}>
                  <div className="h-full rounded-full" style={{ width: `${c.pct}%`, background: c.color }} />
                </div>
                <span className="text-[9px] font-bold w-8 text-right" style={{ color: NAVY }}>{c.count}</span>
              </div>);

          })}
        </div>
      </div>

      {/* current buyer profile — highest intent score */}
      <div className="rounded-xl bg-white p-2 flex items-center gap-2.5 mb-2" style={{ border: '1px solid #2563eb' }}>
        <div className="relative shrink-0">
          <span className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: BLUE }}>J</span>
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-white" style={{ background: '#dc2743', border: '1.5px solid #fff' }}>
            <Instagram className="w-2 h-2" strokeWidth={2.5} />
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold flex items-center gap-1" style={{ color: NAVY }}>
            Jessica Chen
            <span className="text-[8px] font-medium text-gray-400">· Current Buyer</span>
          </p>
          <p className="text-[9px] text-gray-500">via Instagram · Lead since Jul 22</p>
        </div>
        <div className="flex flex-col items-end shrink-0">
          <span className="text-[6px] uppercase tracking-wider font-bold text-gray-400">Intent Score</span>
          <span className="text-base font-extrabold leading-none" style={{ color: BLUE }}>88</span>
          <span className="text-[7px] font-semibold text-emerald-500">Top of funnel</span>
        </div>
      </div>

      {/* buyer journey detail dashboard */}
      <div className="rounded-xl bg-white shadow-sm overflow-hidden" style={{ border: '1px solid #e2e8f5' }}>
        {/* buyer journey overview header */}
        <div className="flex items-center justify-between px-2.5 py-2" style={{ borderBottom: '1px solid #e2e8f5', background: '#f8faff' }}>
          <p className="text-[10px] font-bold" style={{ color: NAVY }}>Buyer Journey Overview</p>
          <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-gray-500">
            All Buyers <ChevronDown className="w-3 h-3" />
          </span>
        </div>
        <div className="flex">
          <div className="w-20 shrink-0 space-y-0.5 p-1.5" style={{ borderRight: '1px solid #e2e8f5', background: '#f8faff' }}>
            {['Overview', 'Properties', 'Buyers', 'Activity', 'Messages', 'Reports', 'Settings'].map((s, i) =>
            <div
              key={s}
              className="flex items-center gap-1 px-1.5 py-1 rounded-md text-[9px] font-semibold"
              style={i === 0 ? { background: BLUE, color: '#fff' } : { color: '#64748b' }}>
              
                {s}
              </div>
            )}
          </div>
          <div className="flex-1 p-2 space-y-1.5">
            <DashCard letter="A" icon={UserCheck} title="Who is the Decision Maker?">
              <div className="flex -space-x-1.5">
                {['Jessica', 'Michael', 'Sophia', 'David'].map((name, i) =>
                <div key={name} className="flex flex-col items-center">
                    <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white ring-2 ring-white"
                    style={{ background: i === 0 ? BLUE : ['#7c3aed', '#0ea5e9', '#64748b'][i - 1] }}>
                    
                      {name[0]}
                    </span>
                    {i === 0 &&
                  <span className="flex items-center gap-0.5 text-[8px] font-bold mt-0.5" style={{ color: BLUE }}>
                        Jessica
                        <Instagram
                      className="w-2.5 h-2.5"
                      style={{ color: '#dc2743' }}
                      strokeWidth={2.5} />
                    
                      </span>
                  }
                  </div>
                )}
              </div>
            </DashCard>
            <DashCard letter="B" icon={ListChecks} title="What Are The Unresolved?">
              <p className="text-[9px]" style={{ color: NAVY }}>• HOA fee justification</p>
              <p className="text-[9px]" style={{ color: NAVY }}>• Natural light in primary bedroom</p>
            </DashCard>
            <DashCard letter="C" icon={AlertTriangle} title="What Are The Obstacles?">
              <p className="text-[9px]" style={{ color: NAVY }}>• Budget concern</p>
              <p className="text-[9px]" style={{ color: NAVY }}>• Needs consensus</p>
            </DashCard>
            <DashCard letter="D" icon={FileCheck2} title="What Decisions Have Been Made?">
              <p className="text-[9px] flex items-center gap-1" style={{ color: NAVY }}><span className="text-emerald-500">✓</span>Rooftop view</p>
              <p className="text-[9px] flex items-center gap-1" style={{ color: NAVY }}><span className="text-emerald-500">✓</span>Location</p>
              <p className="text-[9px] flex items-center gap-1" style={{ color: NAVY }}><span className="text-emerald-500">✓</span>Layout</p>
            </DashCard>
            <DashCard letter="E" icon={Clock} title="Who Has The Ball?">
              <div className="flex items-center gap-0.5">
                {['Info Sent', 'In Review', 'Decision Pending', 'Move Forward'].map((s, i) =>
                <div key={s} className="flex-1 flex items-center gap-0.5">
                    <div
                    className="flex-1 rounded-md px-1 py-1 text-center text-[7.5px] font-semibold leading-tight"
                    style={i < 2 ? { background: BLUE, color: '#fff' } : { background: '#eef2ff', color: NAVY }}>
                    
                      {s}
                    </div>
                    {i < 3 && <ArrowRight className="w-2 h-2 text-gray-300 shrink-0" />}
                  </div>
                )}
              </div>
            </DashCard>
          </div>
        </div>
      </div>
      <FeatureRow items={[
      { icon: TrendingUp, label: 'Engagement High' },
      { icon: Users, label: 'Active Participants: 4' },
      { icon: MessageSquare, label: 'Total Comments: 18' },
      { icon: Calendar, label: 'Next Follow-up: Jessica' }]
      } />
    </StepCard>);

}

export default function FreeStartBuyerJourney() {
  return (
    <section id="how-it-works" className="py-10 md:py-14 px-4" style={{ background: SECTION_BG }}>
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="font-bold leading-tight text-2xl md:text-2xl" style={{ color: NAVY }}>
            A 3D Collaborative Workspace That Keeps You
            <br />
            <span style={{ color: BLUE }}>Involved Throughout the Buyer's Journey</span>
          </h2>
          <p className="mt-3 text-sm md:text-base" style={{ color: '#6b7280' }}>
            From sharing to discussing to deciding — Hapstr keeps you in the loop.
          </p>
        </div>

        <div className="mt-10 flex flex-col md:flex-row md:items-stretch gap-3 overflow-x-auto md:overflow-x-scroll pb-2">
          <div className="w-full md:w-[500px] md:shrink-0"><StepOne /></div>
          <ArrowBetween />
          <div className="w-full md:w-[500px] md:shrink-0"><StepTwo /></div>
          <ArrowBetween />
          <div className="w-full md:w-[520px] md:shrink-0"><StepThree /></div>
        </div>
      </div>
    </section>);

}