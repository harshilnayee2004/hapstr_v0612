import * as Icons from 'lucide-react';
import { Circle } from 'lucide-react';

/** Render a Lucide icon by PascalCase export name (e.g. "Home"). */
export function LucideIconByName({ name, className, ...props }) {
  if (!name) return null;
  const Icon = Icons[name] || Circle;
  return <Icon className={className} aria-hidden {...props} />;
}

export function roomOptionIconName(room) {
  if (room?.icon) return room.icon;
  return null;
}