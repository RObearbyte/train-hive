# Design uplift: "Bold athletic"

Direction approved by the owner on 2026-12-04 (look B of three; reference: Strava) and **applied to the app the same day**.
`docs/DESIGN.md` describes the result. The plan below is kept as a record; it landed as one commit.

## Direction
- A navy hero with the orange hexagon lattice on main screens, carrying one headline or big number.
- Barlow Condensed (700/800, italic uppercase) for headlines, numbers and buttons; Barlow for everything people read.
- Teal stays the action colour. Orange adds energy: tags, bell, accent bars, highlights on navy.
- Status stays glyph + label + fill style; the mapping in `docs/DESIGN.md` is unchanged.

## Tokens
| Colour token | Light | Dark |
|---|---|---|
| background | #EEF1F4 | #08111D |
| surface / surfaceRaised | #FFFFFF / #FFFFFF | #101F33 / #172B45 |
| accentText (new): orange as text | #9A3F0B | #F47735 |
| heroAccent (new): orange on navy | #F47735 | #F47735 |
| track (new): progress track | #D3DBE2 | #2B4561 |

All other colour tokens and the spacing scale are unchanged. Radius `sm/md/lg/xl`: 4 / 6 / 8 / 12 (was 6 / 10 / 16 / 24).

| Type variant | Size / line | Font |
|---|---|---|
| numeral (new) | 56 / 56 | Condensed 800 |
| numeralSm (new) | 40 / 40 | Condensed 800 |
| display | 46 / 46 | Condensed 800 italic uppercase |
| title | 32 / 34 | Condensed 800 italic uppercase |
| heading | 22 / 26 | Condensed 800 italic uppercase |
| cardTitle (new) | 24 / 26 | Condensed 700 uppercase |
| button (new) | 20 / 24 | Condensed 700 italic uppercase |
| body | 16 / 22 | Barlow 400 |
| label | 15 / 20 | Barlow 600 |
| caption | 13 / 18 | Barlow 400 |
| overline (new) | 12 / 16, tracking 1 | Barlow 700 uppercase |

64 text and control colour pairs were checked against WCAG AA in the mock generator and pass. Text over the hexagon
lines was not checked.

## Approved changes beyond restyling
1. Home hero: attendance rate, attended and "going" RSVPs for the last 30 days (`useMyStatistics` exists).
2. Home next-up card: participant initials (`useParticipants` exists).
3. Event details: the RSVP card moves above the location card.

No backend change is expected for these; confirm the data shapes when building them.

## Apply plan (one commit per step)
1. **Fonts.** Bundle the Barlow and Barlow Condensed files (OFL) and load them with `expo-font`. No runtime requests to
   Google (privacy). One family name per weight/style. Keep the splash until loaded; fall back to the system font on error.
   Check Romanian diacritics, the web export and service worker caching, and whether a new APK is needed.
2. **Theme.** `src/ui/theme/colors.ts` and `tokens.ts`: new values, tokens and variants. Extend the contrast tests.
3. **UI kit.** Text (lower font-scale cap for large numerals), Button, Card, SegmentedControl, ProgressBar, StatusBadge,
   Banner, TextField, RsvpToggle, ListItem, Avatar, tab bar. New: Hero, Tag, StatTile, AccentCard.
   Replace the font weights and sizes set outside `src/ui/theme/`.
4. **Welcome and onboarding.**
5. **Home and event card**, including changes 1 and 2. Everything the mocks omit stays: banners, push prompt, needs
   attendance, announcements, invite button, discussion chip, kind, course and cancellation lines. If statistics or
   participants fail to load, the hero and card still render.
6. **Event details**, including change 3 and the organizer actions.
7. **Statistics and personal bests.**
8. **Remaining screens** (Events list, forms, Comms, Community, Profile, members, privacy, empty/loading/error states,
   wide web layout with sidebar). Mock these for approval first.
9. **Native icon and splash** from `assets/brand/trainhive-mark.svg` (`docs/GO_LIVE.md` item 19); needs a new APK.

Each step: `npm run typecheck`, `npm run lint`, `npm test`; browser check in light and dark, at 360 px and wide, with
large text; update `docs/DESIGN.md` and `docs/PROGRESS.md`. Device check on Android after steps 3, 5 and 9.

## Risks
- Italic uppercase is harder to read: keep it to short strings; long event titles must wrap, not truncate.
- The mocks shorten some copy ("3 more", "8/12 in"); screen-reader labels keep the full sentences.
- Condensed fonts and large numerals need checking at 360 px and with large text.

## Mockups and Penpot
The tokens (with light and dark themes) and 12 boards are in the owner's Penpot project, file "TrainHive design
(Bold athletic)". The layers are positioned shapes, not components, and are not bound to the tokens. The web mockups
and their generator are outside the repo.
