import { useState, useRef, useEffect } from "react";
import { Lock, MessageSquare } from "lucide-react";
import MessageComposer from "@/components/workspace/MessageComposer";
import MessageMediaDisplay, { isVoiceOnlyComment } from "@/components/workspace/MessageMediaDisplay";
import { cleanListingText } from "@/lib/listingDetails";

function initials(name) {
  const cleaned = cleanListingText(name);
  if (!cleaned) return "?";
  return cleaned.split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

function timeAgo(iso) {
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60000) return "just now";
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
}

export default function MessageThread({
  messages,
  currentRole,
  onSend,
  disabled,
  disabledText,
  placeholder,
  intentContext,
}) {
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (text, mediaFields = {}) => {
    if (sending || disabled) return;
    if (!text.trim() && !mediaFields.media_url) return;
    setSending(true);
    try {
      await onSend(text.trim(), mediaFields);
      setContent("");
    } finally {
      setSending(false);
    }
  };

  const emptyCopy =
    currentRole === "buyer"
      ? "Say hello to the listing agent. Your tour photos stay private until you share them here."
      : "Say hello — buyers who toured this home will see your note here. Their photos stay private unless they share them.";

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#F7F3EE]">
      <div className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 px-3 sm:px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex min-h-[12rem] flex-col items-center justify-center text-center px-6 gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DCD2] bg-white shadow-sm">
              <MessageSquare className="h-5 w-5 text-[#6F6A63]" />
            </div>
            <p className="text-[15px] leading-[22px] text-[#6F6A63] max-w-sm">{emptyCopy}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => {
              const isMine = m.sender_role === currentRole;
              const label = cleanListingText(m.sender_name) || (isMine ? "You" : "Buyer");
              return (
                <div
                  key={m.id}
                  className={`flex items-end gap-2 ${isMine ? "flex-row-reverse" : "flex-row"}`}
                >
                  <div
                    className="shrink-0 w-8 h-8 rounded-full bg-white border border-[#E4DCD2] flex items-center justify-center text-[11px] font-bold text-[#14161C]"
                    aria-hidden
                  >
                    {initials(label)}
                  </div>
                  <div
                    className={`w-fit max-w-[min(78%,20rem)] rounded-2xl px-3 py-2 shadow-sm ${
                      isMine
                        ? "bg-[#14161C] text-[#F7F3EE] rounded-br-md"
                        : "bg-white text-[#14161C] border border-[#E4DCD2] rounded-bl-md"
                    }`}
                  >
                    {!isVoiceOnlyComment(m) && cleanListingText(m.content) ? (
                      <p className="text-[15px] leading-[22px] whitespace-pre-wrap break-words">
                        {m.content}
                      </p>
                    ) : null}
                    <MessageMediaDisplay
                      comment={m}
                      compact
                      variant={isMine ? "onPrimary" : "light"}
                      imageClassName={`mt-2 rounded-xl max-h-40 w-full object-cover ${isMine ? "border border-white/20" : ""}`}
                    />
                    <p className={`text-[11px] mt-1 ${isMine ? "text-white/55" : "text-[#6F6A63]"}`}>
                      {timeAgo(m.created_date)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-[#E4DCD2] bg-[#F7F3EE] px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        {disabled ? (
          <div className="flex items-center gap-2 px-3 py-2.5 bg-white border border-[#E4DCD2] rounded-2xl text-xs text-[#6F6A63]">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            {disabledText}
          </div>
        ) : (
          <MessageComposer
            value={content}
            onChange={setContent}
            onSend={handleSend}
            sending={sending}
            appearance="calm"
            placeholder={placeholder || "Write a message…"}
            intentContext={intentContext}
          />
        )}
      </div>
    </div>
  );
}
