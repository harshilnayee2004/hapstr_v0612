import { getIntentScoreStyles } from "@/lib/intentScore";

function initials(name) {
  if (!name) return "?";
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

export default function ThreadListItem({
  title,
  subtitle,
  name,
  photoUrl,
  lastMessage,
  timeLabel,
  unreadCount = 0,
  active,
  waiting,
  intentScore,
  onClick,
}) {
  const showIntent = intentScore != null && Number(intentScore) > 0;
  const scoreStyles = showIntent ? getIntentScoreStyles(intentScore) : null;
  const displayName = name || title || "?";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex min-h-[64px] items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1A1A2E] ${
        // Daisy fix: on phones the list is its own screen, so no row should look pre-selected.
        active ? "border border-transparent sm:bg-primary/10 sm:border-primary/30 hover:bg-secondary/60" : "hover:bg-secondary/60 border border-transparent"
      }`}
    >
      <div className="relative shrink-0">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt=""
            className="w-9 h-9 rounded-full object-cover bg-secondary"
            loading="lazy"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground">
            {initials(displayName)}
          </div>
        )}
        {scoreStyles && (
          <span
            className={`absolute -bottom-1 -right-1 min-w-[20px] h-5 px-1 rounded-full ring-2 ${scoreStyles.bg} ${scoreStyles.ring} text-[10px] font-bold text-white tabular-nums flex items-center justify-center`}
            title={`Intent score: ${intentScore}`}
          >
            {intentScore}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className={`text-sm truncate ${unreadCount > 0 ? "font-bold text-foreground" : "font-semibold text-foreground"}`}>
            {displayName}
          </p>
          {waiting && (
            <span className="inline-flex h-5 shrink-0 items-center rounded-full border border-[#F0D9B5] bg-[#FFF8EC] px-2 text-[12px] font-semibold leading-none text-[#8A4B08]">
              Waiting
            </span>
          )}
          <span className="ml-auto flex items-center gap-1.5 shrink-0">
            {timeLabel ? (
              <span className="text-[12px] text-muted-foreground tabular-nums">{timeLabel}</span>
            ) : null}
            {unreadCount > 0 ? (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-[12px] font-bold leading-none text-primary-foreground flex items-center justify-center tabular-nums">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            ) : null}
          </span>
        </div>
        {subtitle ? <p className="text-xs text-muted-foreground truncate">{subtitle}</p> : null}
        {lastMessage ? (
          <p className={`text-xs truncate mt-0.5 ${unreadCount > 0 ? "text-foreground/80 font-medium" : "text-muted-foreground"}`}>
            {lastMessage}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground truncate mt-0.5">No messages yet</p>
        )}
      </div>
    </button>
  );
}
