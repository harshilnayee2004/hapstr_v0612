import {
  LayoutDashboard,
  Box,
  Camera,
  Users,
  MessageSquare,
  Search,
  DoorOpen,
  Scale,
  BarChart3,
  History,
  Settings,
  FileSignature,
  CalendarDays,
  Share2,
  Map,
  IdCard,
  Calculator,
} from 'lucide-react';

/** Icons keyed by `${workspace}:${id}` from lib/workspaceRoutes.js. */
export const NAV_ICONS = {
  'realtor:home': LayoutDashboard,
  'realtor:listings': Box,
  'realtor:open-houses': Camera,
  'realtor:buyers': Users,
  'realtor:messages': MessageSquare,
  'realtor:reports': BarChart3,
  'realtor:listing-history': History,
  'realtor:settings': Settings,
  'buyer:home': LayoutDashboard,
  'buyer:browse': Search,
  'buyer:open-houses': DoorOpen,
  'buyer:compare': Scale,
  'buyer:messages': MessageSquare,
  'buyer:offer': FileSignature,
  'buyer:calendar': CalendarDays,
  'buyer:shared': Share2,
  'buyer:map': Map,
  'buyer:business-cards': IdCard,
  'buyer:affordability': Calculator,
};

export function navIcon(workspace, id) {
  return NAV_ICONS[`${workspace}:${id}`] || LayoutDashboard;
}
