import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Send, Loader2 } from 'lucide-react';

export default function BuyerChatbot({ showcase, inline = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize conversation
  useEffect(() => {
    const init = async () => {
      try {
        const convo = await base44.agents.createConversation({
          agent_name: 'buyer_qa',
          metadata: {
            name: `Property Inquiry - ${showcase?.title}`,
            description: `Buyer inquiry about property at ${showcase?.address}`,
            showcase_id: showcase?.id,
            property_address: showcase?.address,
            property_title: showcase?.title,
            property_price: showcase?.price,
            property_beds: showcase?.beds,
            property_baths: showcase?.baths,
            property_sqft: showcase?.sqft,
          },
        });
        setConversationId(convo.id);
        setMessages([{
          role: 'assistant',
          content: `Hi! I'm here to help you learn more about **${showcase?.title}** located at ${showcase?.address}. Feel free to ask me anything about the property, neighborhood, pricing, features, or your needs. What would you like to know?`,
        }]);
      } catch (e) {
        console.error('Failed to initialize chat:', e);
      }
      setInitializing(false);
    };
    init();
  }, [showcase?.id]);

  // Subscribe to conversation updates
  useEffect(() => {
    if (!conversationId) return;
    const unsub = base44.agents.subscribeToConversation(conversationId, (data) => {
      setMessages(data.messages || []);
    });
    return unsub;
  }, [conversationId]);

  const handleSend = async () => {
    if (!input.trim() || loading || !conversationId) return;

    setLoading(true);
    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);

    try {
      await base44.agents.addMessage({ id: conversationId }, {
        role: 'user',
        content: userMsg,
      });
    } catch (e) {
      console.error('Failed to send message:', e);
      setMessages(prev => prev.slice(0, -1));
    }
    setLoading(false);
  };

  const suggestedQuestions = [
    'What neighborhoods nearby are safe?',
    'What schools are in this area?',
    'How long to commute to downtown?',
    'What\'s the average home price here?',
  ];

  const containerClass = inline
    ? 'flex flex-col h-full bg-background'
    : 'fixed bottom-6 right-6 z-40 w-96 max-h-96 bg-card border border-border rounded-2xl shadow-xl flex flex-col overflow-hidden';

  return (
    <>
      <div className={containerClass}>
          {/* Header */}
          <div className="bg-primary text-white px-4 py-3">
            <h3 className="font-semibold text-sm">Property Questions?</h3>
            <p className="text-xs opacity-80">Ask me anything about {showcase?.address}</p>
          </div>

          {/* Messages area */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {initializing ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                <span className="text-xs">Starting chat...</span>
              </div>
            ) : (
              <>
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs px-3 py-2 rounded-lg text-sm ${
                        msg.role === 'user'
                          ? 'bg-primary text-white'
                          : 'bg-secondary text-foreground'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-secondary text-foreground px-3 py-2 rounded-lg flex items-center gap-2">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span className="text-xs">Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Suggested questions (show when no user messages yet) */}
          {!initializing && messages.filter(m => m.role === 'user').length === 0 && (
            <div className="px-3 py-2 border-t border-border/50">
              <p className="text-xs text-muted-foreground mb-2 font-medium">Suggested:</p>
              <div className="space-y-1.5">
                {suggestedQuestions.slice(0, 2).map((q, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setInput(q);
                      // Auto-send after a brief delay for UX
                      setTimeout(() => {
                        const event = new KeyboardEvent('keydown', { key: 'Enter' });
                        handleSend();
                      }, 100);
                    }}
                    className="w-full text-left px-2 py-1.5 text-xs rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input area */}
          <div className="border-t border-border/50 p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              placeholder="Ask a question..."
              className="flex-1 px-3 py-2 text-sm bg-secondary border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
              disabled={loading}
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="p-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          </div>
          </>
          );
          }