import { describe, expect, it } from 'vitest';

import type { GoingListEntry } from '@/lib/database.types';
import { darkColors, lightColors } from '@/ui/theme/colors';

import {
  cleanGuestName,
  csvCell,
  goingCountsText,
  goingListCsv,
  goingListFileName,
  goingListText,
  goingRows,
  guestNameError,
} from './goingList';

const entries: GoingListEntry[] = [
  { user_id: 'u2', display_name: 'bogdan', guest_name: null },
  { user_id: 'u1', display_name: 'Ana Popescu', guest_name: 'Ion Ionescu' },
  { user_id: 'u3', display_name: 'Șerban, "Ș"', guest_name: '=HYPERLINK("x")' },
];

describe('guest name', () => {
  it('collapses spaces and trims', () => {
    expect(cleanGuestName('  Ion \n  Ionescu ')).toBe('Ion Ionescu');
  });
  it('needs a name of at most 60 characters', () => {
    expect(guestNameError('   ')).toBe("Write your guest's name.");
    expect(guestNameError('a'.repeat(60))).toBeNull();
    expect(guestNameError('a'.repeat(61))).toBe('Use at most 60 characters.');
  });
});

describe('goingRows', () => {
  it('sorts members by name and puts each guest after their member', () => {
    expect(goingRows(entries).map((row) => `${row.kind}:${row.name}`)).toEqual([
      'member:Ana Popescu',
      'guest:Ion Ionescu',
      'member:bogdan',
      'member:Șerban, "Ș"',
      'guest:=HYPERLINK("x")',
    ]);
  });
});

describe('counts', () => {
  it('counts members and guests as people', () => {
    expect(goingCountsText(entries)).toBe('5 people: 3 members and 2 guests');
    expect(goingCountsText([entries[0]])).toBe('1 person: 1 member');
    expect(goingCountsText([])).toBe('0 people: 0 members');
  });
});

describe('goingListText', () => {
  it('lists names only, with the +1 note', () => {
    expect(
      goingListText({ title: 'Winter 10K', when: 'Sat 10 Jan, 10:00', place: 'Cluj', entries: entries.slice(0, 2) }),
    ).toBe(
      [
        'Going: Winter 10K',
        'Sat 10 Jan, 10:00',
        'Cluj',
        '3 people: 2 members and 1 guest',
        '',
        '- Ana Popescu',
        '- Ion Ionescu (+1 to Ana Popescu)',
        '- bogdan',
      ].join('\n'),
    );
  });
  it('says when nobody is going', () => {
    expect(goingListText({ title: null, when: null, place: null, entries: [] })).toBe(
      'Going\n0 people: 0 members\n\nNobody is going yet.',
    );
  });
});

describe('CSV', () => {
  it('quotes and neutralises formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('+40 7')).toBe("'+40 7");
    expect(csvCell('-x')).toBe("'-x");
    expect(csvCell('@x')).toBe("'@x");
  });
  it('has a header, a byte order mark and one row per person', () => {
    const csv = goingListCsv(entries);
    expect(csv.startsWith('\uFEFFName,Type,Guest of\r\n')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Name,Type,Guest of',
      'Ana Popescu,Member,',
      'Ion Ionescu,Guest (+1),Ana Popescu',
      'bogdan,Member,',
      '"Șerban, ""Ș""",Member,',
      `"'=HYPERLINK(""x"")",Guest (+1),"Șerban, ""Ș"""`,
      '',
    ]);
  });
  it('names the file from the title and date', () => {
    expect(goingListFileName('Maratonul Clujului: 42 km!', '2027-04-11')).toBe(
      'going-maratonul-clujului-42-km-2027-04-11.csv',
    );
    expect(goingListFileName(null, null)).toBe('going.csv');
  });
});

describe('golden +1 badge colours', () => {
  const luminance = (hex: string) => {
    const channel = (i: number) => {
      const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ])('keeps the "+1" text readable in %s mode', (_name, palette) => {
    expect(ratio(palette.onGuest, palette.guest)).toBeGreaterThanOrEqual(4.5);
  });
});
