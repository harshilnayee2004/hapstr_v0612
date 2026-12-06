import { useState, useRef, useEffect } from "react";
import { Bot, Send, Loader2, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { track } from "@/lib/analytics";

const RAINBOW_CSS = `
  .rainbow-chatbot-wrap {
    padding: 2px;
    border-radius: 12px;
    background: conic-gradient(from 0deg, #1A1A2E, #ff6b35, #ffd700, #00e5ff, #7c3aed, #1A1A2E);
    animation: rainbowHue 2.5s linear infinite;
  }
  @keyframes rainbowHue {
    0%   { filter: hue-rotate(0deg); }
    100% { filter: hue-rotate(360deg); }
  }
`;

export default function BuyerAIChatbot({ lead, showcase, comments = [], invites = [] }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: `Hi! I'm your AI assistant for **${lead.lead_name}**'s interaction with this listing. I have full context of their session, family workspace activity, room engagement, and discussion history. Ask me anything — e.g. *"What rooms did they spend the most time in?"* or *"Did they invite family?"*`
      }]);
    }
    if (open) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const buildContext = () => {
    const roomEngagement = lead.room_engagement
      ? Object.entries(lead.room_engagement)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}s`)
          .join(", ")
      : "none";

    const amenities = lead.amenities_viewed
      ? Object.entries(lead.amenities_viewed)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k}: ${v}x`)
          .join(", ")
      : "none";

    const routes = lead.route_plans
      ? Object.entries(lead.route_plans)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}x`)
          .join(", ")
      : "none";

    const commentSummary = comments.length > 0
      ? comments.slice(0, 10).map(c => `[${(c.attachment || 'general').replace(/_/g, ' ')}] "${c.content}"`).join("\n")
      : "No comments";

    const inviteSummary = invites.length > 0
      ? invites.map(i => `${i.invitee_name || i.invitee_email} (${i.role}) — ${i.status}`).join(", ")
      : "No family/partner workspace invitations";

    return `
BUYER PROFILE:
- Name: ${lead.lead_name || "Unknown"}
- Email: ${lead.email || "—"}
- Profile Type: ${lead.buyer_profile_type || "Unknown"}
- Purchase Readiness: ${lead.purchase_readiness || "Browsing"}
- Intent Score: ${lead.buyer_intent_score || 0}/100
- Status: ${lead.status || "New"}
- Source: ${lead.first_touch_source || lead.source || "Direct"}
- AI Budget Signal: ${lead.ai_budget_signal || "Unknown"}
- AI Key Priorities: ${lead.ai_key_priorities || "Unknown"}

LISTING: ${showcase?.title || lead.property_viewed || "Unknown"}
Address: ${showcase?.address || "—"}
Price: ${showcase?.price || "—"}

SESSION ANALYTICS:
- Total Session Time: ${lead.session_duration || 0}s
- Time in 3D Model: ${lead.model_time_spent || 0}s
- Number of Visits: ${lead.number_of_visits || 0}
- 3D Rotations: ${lead.property_rotations || 0}
- Zoom Interactions: ${lead.zoom_interactions || 0}
- AI Chat Messages: ${lead.ai_chat_messages || 0}
- Listing Shares: ${lead.listing_shares || 0}
- Collaborators Invited: ${lead.collaborators_count || 0}
- Preferred Time of Day: ${lead.preferred_time_of_day || "—"}
- Preferred Season: ${lead.preferred_season || "—"}
- Interior Design Sessions: ${lead.interior_design_sessions || 0}
- Furniture Placements: ${lead.furniture_placements || 0}

ROOM ENGAGEMENT (seconds):
${roomEngagement}

AMENITIES EXPLORED:
${amenities}

ROUTE SIMULATIONS:
${routes}

FAMILY / WORKSPACE INVITATIONS:
${inviteSummary}

DISCUSSION COMMENTS (from the family workspace):
${commentSummary}
`.trim();
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    track('buyer_chatbot_message_sent', { showcase_id: showcase?.id });
    const userMsg = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    const history = newMessages
      .slice(-8)
      .map(m => `${m.role === "user" ? "Realtor" : "Assistant"}: ${m.content}`)
      .join("\n");

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are an AI real estate analyst assistant helping a realtor understand a specific buyer's behavior and family interactions with a property listing.

FULL BUYER & LISTING CONTEXT:
${buildContext()}

CONVERSATION SO FAR:
${history}

Realtor's latest question: "${text}"

Answer clearly and concisely. Focus on actionable insights. If family workspace was used, highlight collaboration dynamics. Use bullet points when listing multiple things. Keep response under 150 words unless more detail is needed.`,
    });

    setMessages(prev => [...prev, { role: "assistant", content: result }]);
    setLoading(false);
  };

  return (
    <div>
      <style>{RAINBOW_CSS}</style>
      <div className="rainbow-chatbot-wrap">
        <div className="rounded-[10px] overflow-hidden" style={{ background: 'hsl(var(--card))' }}>
          {/* Toggle header */}
          <button
            onClick={() => {
              const next = !open;
              if (next) track('buyer_chatbot_opened', { showcase_id: showcase?.id });
              setOpen(next);
            }}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-primary/10 transition-colors"
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-foreground">AI Buyer Analyst</p>
                <p className="text-[10px] text-muted-foreground">Ask about {lead.lead_name}'s interactions & family activity</p>
              </div>
            </div>
            {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>

          {open && (
            <div className="border-t border-primary/20">
              {/* Messages */}
              <div className="h-56 overflow-y-auto px-4 py-3 space-y-3">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                      <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mr-2 mt-0.5">
                        <Bot className="w-3.5 h-3.5 text-primary" />
                      </div>
                    )}
                    <div className={`max-w-[80%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-primary text-white rounded-tr-sm"
                        : "bg-secondary/80 text-foreground rounded-tl-sm"
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mr-2">
                      <Bot className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="bg-secondary/80 rounded-xl rounded-tl-sm px-3 py-2 flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 text-primary animate-spin" />
                      <span className="text-xs text-muted-foreground">Analyzing…</span>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="border-t border-primary/20 px-3 py-2.5 flex gap-2">
                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
                  placeholder="Ask about room interest, family invites, intent…"
                  className="flex-1 bg-secondary/60 border border-border/40 rounded-lg px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/50 transition-colors"
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || loading}
                  className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-40 shrink-0"
                >
                  <Send className="w-3.5 h-3.5 text-white" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}