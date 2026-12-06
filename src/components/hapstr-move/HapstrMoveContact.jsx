import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, X } from 'lucide-react';
import { trackMoveEvent } from '@/lib/hapstrMoveSession';

const AGENT = {
  name: 'David Thomason',
  title: 'Real Estate Professional',
  photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=60'
};

const inputCls = 'w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-pink-400 focus:ring-2 focus:ring-pink-100 outline-none text-sm text-slate-900';

export default function HapstrMoveContact({ onSave, onBack }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [showPopup, setShowPopup] = useState(false);
  const navigate = useNavigate();

  function submit(e) {
    e.preventDefault();
    onSave({ name, email, phone });
    setShowPopup(true);
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          Let's connect you with David.
        </h2>
        <p className="mt-2 text-sm text-slate-500">Share your contact info and David will send you the listings.

        </p>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        
        <p className="font-bold text-slate-900">{AGENT.name}</p>
        <p className="text-xs text-slate-500">{AGENT.title}</p>
        <p className="text-[10px] text-slate-400">Sample agent for this MVP — a participating realtor will be connected.</p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputCls} />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone (optional)</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 000-0000" className={inputCls} />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}>
          
          Contact David
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {onBack &&
      <button onClick={onBack} className="w-full text-xs text-slate-400 underline">Back</button>
      }

      {showPopup &&
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center relative">
            <button
            onClick={() => setShowPopup(false)}
            className="absolute top-3 right-3 text-slate-400 hover:text-slate-600"
            aria-label="Close">
            
              <X className="w-4 h-4" />
            </button>
            <div className="w-12 h-12 mx-auto rounded-full bg-green-100 flex items-center justify-center">
              <Check className="w-6 h-6 text-green-600" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
              We will reach out to you shortly.
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Thanks{name ? `, ${name}` : ''} — David will send you the listings and follow up soon.
            </p>
            <button
            onClick={() => {
              trackMoveEvent('move_flow_completed');
              navigate('/buyer-open-house');
            }}
            className="mt-5 w-full py-3 rounded-xl text-sm font-bold text-white"
            style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}>

              Got it
            </button>
          </div>
        </div>
      }
    </div>);

}