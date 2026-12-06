import { base44 } from '@/api/base44Client';

export async function saveOpenHouseCalendarEvent(data) {
  return base44.entities.OpenHouseCalendarEvent.create(data);
}

export async function listOpenHouseCalendarEvents() {
  return base44.entities.OpenHouseCalendarEvent.list('-open_house_date', 100);
}

export async function deleteOpenHouseEvent(id) {
  return base44.entities.OpenHouseCalendarEvent.delete(id);
}