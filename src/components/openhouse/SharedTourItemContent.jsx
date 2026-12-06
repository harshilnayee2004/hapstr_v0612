export default function SharedTourItemContent({ item }) {
  const video = item.media_type === 'video' || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(item.image_url || '');
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      {item.image_url && (video
        ? <video src={item.image_url} controls playsInline className="max-h-[70svh] w-full object-contain" />
        : <img src={item.image_url} alt={item.caption || 'Shared tour photo'} className="max-h-[70svh] w-full object-contain" />)}
      {item.caption && <p className="whitespace-pre-wrap p-5 text-card-foreground">{item.caption}</p>}
      {!item.image_url && !item.caption && <p className="p-5 text-muted-foreground">This item is empty.</p>}
    </article>
  );
}