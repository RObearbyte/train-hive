/**
 * The organizers' going list: members who are going now, each followed by their +1 guest.
 * Pure. Used for the screen, the copied / shared text and the CSV file for a venue. It holds
 * display names and guest names only: never contacts, About you details or anything else.
 */
import type { GoingListEntry } from '@/lib/database.types';

/** Longest guest name the server accepts (characters, after trimming). */
export const GUEST_NAME_MAX = 60;

export type GoingRow =
  | { kind: 'member'; key: string; name: string; guestName: string | null }
  | { kind: 'guest'; key: string; name: string; hostName: string };

/** The guest name as the server will store it: spaces collapsed and trimmed. */
export function cleanGuestName(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** An error message for the +1 name field, or null when it can be saved. */
export function guestNameError(text: string): string | null {
  const name = cleanGuestName(text);
  if (name === '') return "Write your guest's name.";
  if ([...name].length > GUEST_NAME_MAX) return `Use at most ${GUEST_NAME_MAX} characters.`;
  return null;
}

/** Sorted by member name; each guest right after the member who brings them. */
export function goingRows(entries: readonly GoingListEntry[]): GoingRow[] {
  const sorted = [...entries].sort(
    (a, b) =>
      a.display_name.localeCompare(b.display_name, undefined, { sensitivity: 'base' }) ||
      a.user_id.localeCompare(b.user_id),
  );
  const rows: GoingRow[] = [];
  for (const entry of sorted) {
    rows.push({ kind: 'member', key: entry.user_id, name: entry.display_name, guestName: entry.guest_name });
    if (entry.guest_name) {
      rows.push({
        kind: 'guest',
        key: `${entry.user_id}:guest`,
        name: entry.guest_name,
        hostName: entry.display_name,
      });
    }
  }
  return rows;
}

export function goingCounts(entries: readonly GoingListEntry[]) {
  const members = entries.length;
  const guests = entries.filter((entry) => entry.guest_name).length;
  return { members, guests, people: members + guests };
}

/** "12 people: 10 members and 2 guests" / "1 person: 1 member". */
export function goingCountsText(entries: readonly GoingListEntry[]): string {
  const { members, guests, people } = goingCounts(entries);
  const head = `${people} ${people === 1 ? 'person' : 'people'}`;
  const memberPart = `${members} ${members === 1 ? 'member' : 'members'}`;
  if (guests === 0) return `${head}: ${memberPart}`;
  return `${head}: ${memberPart} and ${guests} ${guests === 1 ? 'guest' : 'guests'}`;
}

export function guestNote(hostName: string): string {
  return `+1 to ${hostName}`;
}

/** Plain text for Copy / Share (a chat with the venue). */
export function goingListText(input: {
  title: string | null;
  when: string | null;
  place: string | null;
  entries: readonly GoingListEntry[];
}): string {
  const lines: string[] = [input.title ? `Going: ${input.title}` : 'Going'];
  if (input.when) lines.push(input.when);
  if (input.place) lines.push(input.place);
  lines.push(goingCountsText(input.entries), '');
  const rows = goingRows(input.entries);
  if (rows.length === 0) lines.push('Nobody is going yet.');
  for (const row of rows) {
    lines.push(row.kind === 'member' ? `- ${row.name}` : `- ${row.name} (${guestNote(row.hostName)})`);
  }
  return lines.join('\n');
}

/**
 * One CSV cell. Quotes when needed, and neutralises text a spreadsheet would run as a formula
 * (a name starting with =, +, -, @, tab or carriage return gets a leading apostrophe).
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV for a spreadsheet: Name, Type, Guest of. UTF-8 with a byte order mark (Excel and diacritics). */
export function goingListCsv(entries: readonly GoingListEntry[]): string {
  const lines = [['Name', 'Type', 'Guest of']];
  for (const row of goingRows(entries)) {
    lines.push(row.kind === 'member' ? [row.name, 'Member', ''] : [row.name, 'Guest (+1)', row.hostName]);
  }
  return `\uFEFF${lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** "going-winter-10k-2027-01-10.csv": letters and digits only, so it is safe on every platform. */
export function goingListFileName(title: string | null, startsAtLocalDate: string | null): string {
  const slug = (title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return ['going', slug, startsAtLocalDate].filter((part) => part).join('-') + '.csv';
}
