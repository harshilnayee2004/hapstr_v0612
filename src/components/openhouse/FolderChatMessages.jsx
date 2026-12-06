import { useEffect, useRef } from 'react';

export default function FolderChatMessages({ pages, userId }) {
  const bottom = useRef(null);
  const newestId = pages[0]?.messages[0]?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [newestId]);
  const messages = [...pages].reverse().flatMap((page) => [...page.messages].reverse());
  return (
    <div className="space-y-3" aria-live="polite" aria-label="Folder conversation">
      {!messages.length ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No messages yet. Start the conversation about this home.</p> : null}
      {messages.map((message) => (
        <div key={message.id} className={`max-w-[85%] rounded-2xl p-3 ${message.author_id === userId ? 'ml-auto bg-primary text-primary-foreground' : 'bg-card text-card-foreground border border-border'}`}>
          <p className="text-xs font-semibold opacity-80">{message.author_name}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.content}</p>
          <p className="mt-2 text-[10px] opacity-60">{new Date(message.created_date).toLocaleString()}</p>
        </div>
      ))}
      <div ref={bottom} />
    </div>
  );
}