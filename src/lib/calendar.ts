// Hands a meeting to the phone's own calendar as a file, so the app never reads the calendar.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ics, type Meeting } from './core/meetings.ts';

export async function addToCalendar(m: Meeting, group: string) {
  const file = new File(Paths.cache, 'meeting.ics');
  file.create({ overwrite: true });
  file.write(ics(m, group, Date.now()));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Add to calendar' });
}
