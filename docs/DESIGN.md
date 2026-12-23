# TrainHive design system

"Bold athletic" (approved 2026-12-04, see `docs/DESIGN_UPLIFT.md`): a navy hero with the orange hexagon lattice at the top of every screen, condensed italic capitals for headlines, numbers and buttons, calm motion (only `Pressable` feedback), light and dark themes. Everything lives in `src/ui/` and is imported from `@/ui`. Colors exist only in `src/ui/theme/`; components read them through `useTheme()` (system color scheme).

## Tokens

Brand: Midnight Navy `#14263D`, Community Teal `#168F88`, Endurance Blue `#3478C0`, Ember Orange `#F47735`, Warm Sand `#E8D8B8`, Arctic White `#F5F7F8`. Raw brand shades that failed AA as text were darkened or lightened (same hue) rather than used as-is.

| Token | Light | Dark | Use |
|---|---|---|---|
| background | #EEF1F4 | #08111D | screen |
| surface / surfaceRaised | #FFFFFF / #FFFFFF | #101F33 / #172B45 | cards, inputs, list rows |
| border / borderStrong | #D3DBE2 / #6B7A8A | #2B4561 / #8496AA | dividers / input and control outlines (3:1) |
| text / textMuted | #14263D / #4A5B6E | #F5F7F8 / #AAB8C6 | body / secondary |
| primary / onPrimary | #0F766F / #FFFFFF | #3CC0B8 / #0D1A2B | main action (teal; light shade darkened so white text passes) |
| primarySoft / onPrimarySoft | #DDF1EF / #0B5550 | #17413F / #9FE6E1 | selected/pressed tint |
| accent / onAccent | #F47735 / #14263D | #F47735 / #14263D | Ember Orange **fill only**, with navy text (white on orange is 2.6:1, fails) |
| danger / onDanger | #B3261E / #FFFFFF | #FF8F86 / #0D1A2B | destructive, errors |
| success, warning, info | #1B6B43, #8A4B00, #2A67A8 | #62D39B, #F2C14E, #86B8EC | semantic text/icons |
| hero / onHero / onHeroMuted | #14263D / #F5F7F8 / #E8D8B8 | #14263D / #F5F7F8 / #E8D8B8 | brand hero surface (welcome screen): Midnight Navy with Arctic White text and Warm Sand secondary text. Same in both themes; use with `HexMotif`. onHero 14.22:1, onHeroMuted 10.87:1 on hero |
| accentText | #9A3F0B | #F47735 | orange used as text (card dates, record labels) |
| heroAccent | #F47735 | #F47735 | orange on the navy hero (motto, highlighted number, lattice) |
| track | #D3DBE2 | #2B4561 | progress bar track |
| dangerSoft, successSoft, warningSoft, infoSoft | tinted backgrounds for Banner and status | | |
| tierA / onTierA | #C62828 / #FFFFFF (5.62) | #E35D5B / #0D1A2B (4.99) | race tier A (red), always with the letter and "A tier" |
| tierB / onTierB | #F2C14E / #14263D (9.10) | #F2C14E / #0D1A2B (10.43) | race tier B (yellow) |
| tierC / onTierC | #8CC8F2 / #14263D (8.48) | #8CC8F2 / #0D1A2B (9.72) | race tier C (light blue) |

Other scales: spacing `xxs 2, xs 4, sm 8, md 12, lg 16, xl 24, xxl 32, xxxl 48`; radii `sm 4, md 6, lg 8, xl 12, pill`; `MIN_TOUCH_TARGET = 44`; elevation `none/low/medium`.
Typography: Barlow (reading text) and Barlow Condensed (headlines, numbers, buttons), bundled with the app (`src/ui/fonts.ts`, SIL Open Font License, nothing fetched from Google at run time). Each weight is its own family (`fonts` in `tokens.ts`): never add `fontWeight` on top. Variants: giant 62/66, numeral 56/60, numeralSm 40/44, display 44/48, title 32/38, heading 22/28 (these in capitals), cardTitle 23/28 capitals, button 19/24 italic capitals, body 16/22, label 15/20, caption 13/18, overline 12/16 tracked capitals. Reading text scales up to 1.6x; large headlines and numbers have lower caps (`maxFontScale`).

## Contrast (WCAG 2.x, computed from the token values)

The table below predates the 2026-12-04 palette (new page and dark surface colours). The pairs of the new design were checked when it was drawn (64 pairs, all passing) and `src/ui/theme/qa-statusContrast.test.ts` checks status labels, accentText, hero text and the progress fill in both themes. Text over the hexagon lines is not measured.

Required: 4.5:1 for text, 3:1 for large text and UI boundaries. Every pair used by the components passes; the lowest text ratio is 4.87 (info on infoSoft, light) and the lowest UI-boundary ratio is 4.09.

| Pair | Light | Dark |
|---|---|---|
| text on background / surface | 14.22 / 15.28 | 16.29 / 14.22 |
| textMuted on background / surface | 6.49 / 6.97 | 8.65 / 7.55 |
| onPrimary on primary | 5.47 | 7.86 |
| onPrimarySoft on primarySoft | 7.37 | 7.98 |
| onAccent on accent | 5.48 | 5.48 |
| onDanger on danger | 6.54 | 7.94 |
| primary on surface (secondary button, ghost) | 5.47 | 6.86 |
| danger / success / warning / info on surface | 6.54 / 6.50 / 6.80 / 5.83 | 6.93 / 8.23 / 9.10 / 7.34 |
| text on dangerSoft / successSoft / warningSoft / infoSoft | 12.59 / 13.03 / 12.87 / 12.77 | 12.62 / 10.83 / 10.25 / 10.62 |
| accent-tone icon on its Soft bg: danger / success / warning / info | 5.38 / 5.54 / 5.73 / 4.87 | 6.15 / 6.27 / 6.56 / 5.48 |
| borderStrong on surface / background (UI, 3:1) | 4.40 / 4.09 | 5.04 / 5.77 |
| Status fg on its bg: see below | all >= 5.38 | all >= 6.15 |

Decorative `border` (dividers, card outlines) is intentionally low contrast; controls use `borderStrong`. The Ember Orange accent is never used as text or a lone indicator on light backgrounds (2.59:1 on Arctic White).

## Training status mapping

Status is always glyph + label + fill style, never color alone. Provisional states are **outlined**, settled states are **filled/tinted**. `TrainingDisplayStatus` is exported from `@/ui`; `statusMeta` and `useTheme().status` hold the mapping.

| Status | Label | Glyph | Style | Light fg on bg | Dark fg on bg |
|---|---|---|---|---|---|
| awaiting_minimum | Awaiting minimum | circle | outlined, blue | 5.83 (info on surface) | 7.34 |
| minimum_reached | Minimum reached | half-filled circle | **dashed** outline, teal (provisional) | 5.47 | 6.86 |
| finalizing | Finalizing | clock | tinted, warning | 5.73 | 6.56 |
| confirmed | Confirmed | check | **filled** teal | 5.47 | 7.86 |
| cancelled_insufficient | Cancelled: too few | cross | tinted, danger | 5.38 | 6.15 |
| cancelled_organizer | Cancelled by organizer | ban | filled danger | 6.54 | 7.94 |
| completed | Completed | flag | filled neutral | 6.97 | 7.55 |

`StatusBadge` accepts an optional `label` override (e.g. "3 more needed" with `awaiting_minimum`); the glyph and style stay.

## Components (`src/ui/components`)

| Component | Notes |
|---|---|
| Screen | `SafeAreaView` + background; `scroll`, `padded`, `onRefresh`/`refreshing`, `edges` (reduce when a navigator header/tab bar already covers an edge). |
| Hero | The navy top of a screen: title (or `heading`), optional Back, subtitle, controls on the right, a tag above, numbers below. Pass it to `Screen hero`. Sets light status bar icons while shown. |
| Tag, StatTile | Slanted orange label ("Today"); one big number with its label on the hero. |
| Text | `variant` (see Typography), `color` = any color token. Headings get `accessibilityRole="header"`. |
| Button | primary/accent/secondary (outlined)/ghost/danger, sm(44)/md(52)/lg(58), `loading` (spinner, busy+disabled state), `disabled`, `icon`, `fullWidth`. Always has a text label. |
| IconButton | 44x44, `accessibilityLabel` is required. |
| Card | Raised surface; `onPress` makes it a button (give it an `accessibilityLabel` summarising the content). |
| TextField | Label above, helper, error (icon + text, live region), `ref` as a prop (React 19), spreads `TextInput` props so `<Controller render={({field}) => <TextField ref={field.ref} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.x?.message} />}>` works. |
| StatusBadge | See mapping above. |
| ProgressBar | `value`, `target`, `minimum`. A dark tick marks the minimum; the bar is blue below it and teal once reached. Reads as "7 of 10 confirmed. Minimum 6, reached". |
| SegmentedControl | Generic over a string union; tab semantics; 44pt segments. |
| RsvpToggle | Two 60pt options "I'm going" / "Not going"; going = filled teal, not going = filled grey, both with check glyphs; tapping the selected one emits `no_response`; `pending` shows a spinner on the tapped option and ignores taps. |
| ListItem | Title/subtitle, `leading`/`trailing` nodes, chevron when pressable. |
| Avatar | Initials on a soft tint chosen from the name. |
| Banner | info/success/warning/error with distinct glyph and spoken prefix; optional action. |
| EmptyState, LoadingState, ErrorState | Centered blocks; ErrorState has a retry button; the error is announced as an alert. |
| Divider | Hairline, hidden from accessibility. |
| HexMotif | Decorative hexagon lattice that fades towards the left, absolutely fills its parent; place in a header or welcome background. Hidden from accessibility. Needs `react-native-svg`. |
| Icon | Small SVG glyph set (`IconName`, 24 viewBox, 2px round stroke), decorative; the parent supplies the label. Names: circle, circle-half, clock, check, check-circle, close, ban, flag, info, alert, plus, chevron-left, chevron-right, refresh, home, calendar, person, people, map-pin, edit, share, copy, bell, megaphone, chart, external-link, trash. |

## Screen guidance

**Welcome / onboarding.** Navy header area with `HexMotif`, the "One Pack. Stronger together." line, then one task per screen. Code entry: a single `TextField` ("Invitation code", helper "Ask your organizer"), uppercase, no autocorrect, a full-width primary `Button` below; invalid or expired code shows the field error and nothing else changes. Name entry: one `TextField` ("What should your pack call you?"), helper "Shown to your community", primary button "Join". Keep the keyboard visible and the button above it (`Screen scroll`).

**Training card** (list and Home). Order answers the five questions: 1) When: weekday + date + time, `heading`, first line. 2) Where: location, `body`, with the sport/title above it as `label`. 3) How many: `ProgressBar` with the minimum marker and "7 / 10 confirmed". 4) Will it happen: `StatusBadge` (use the "N more needed" label override for awaiting). 5) Am I going: a compact line "You're going" / "Not going" / "No answer yet" with the matching glyph; the full `RsvpToggle` lives on Home and details, not on list cards. Whole card is one pressable with a summarising `accessibilityLabel`.

**Training details.** Same hierarchy at larger size: title, `StatusBadge`, when/where block, then a `Banner` explaining the status in a sentence (provisional: "Minimum reached. Final confirmation happens at the deadline."; cancelled: reason), `ProgressBar`, the `RsvpToggle` (disabled with an explanation when cancelled/completed or past the deadline), then the participant list as `ListItem` + `Avatar` rows grouped Going / Not going / No response. Organizer actions (edit, cancel) are `secondary`/`danger` buttons at the bottom; cancel needs a confirmation.

**Create / edit training.** One scrolling form with `TextField`s via `Controller`: title, location, date/time, minimum, maximum (optional), RSVP deadline, notes. Inline errors on blur and on submit, a summary `Banner` for server errors, primary "Create training" button pinned to the bottom with `loading` while saving. Show the deadline rule in helper text; times are displayed in the training's time zone.

**Home tab.** Pull-to-refresh `Screen`. Top: the next training as a large Training card followed directly by the `RsvpToggle` (one-tap answer without opening details). Below: "Needs your answer" cards, then upcoming ones as compact cards. Empty: `EmptyState` ("No trainings yet", organizers get a "Create a training" action). Loading: `LoadingState`; failure: `ErrorState` with retry.

## Wide web windows

Web only; Android and iOS keep the phone layout. Rules live in `src/features/shell/domain/layout.ts`.

- From 900 px: sidebar instead of the bottom tabs. Welcome becomes two halves (navy brand block left, choices right).
- Column width: 1100 px for statistics and the attendance sheet, 960 px for Home, Events and event details, 720 px for lists, forms and settings.
- From 1100 px (`SPLIT_BREAKPOINT`): Home shows the next event beside attendance, later events and announcements; Events shows cards in two columns with both filters on one line; event details put the answer, the place and organizer actions beside the description, discussion and participants.

## Race tiers and the race calendar

- `TierBadge` (`src/features/races/components`): a filled chip "A tier" (cards, event details) or a 56 px block with the big letter and "TIER" (calendar). Never colour alone: the letter and the word are always there; spoken as "A tier, Main goal race". A race without a tier shows an outlined "No tier".
- `TierPicker`: three chips in the race form (required for races), each with its colour disc and letter, name and one-line meaning; the selected one has a check.
- Race calendar (`/races`, from the Events tab and the Community tab, every member): tier legend, then upcoming races grouped by month (race time zone). Each card: tier block, title, date and time (orange `accentText`), place, type and course ("Trail running · 52 km · D+ 2,600 m"), a coloured left edge in the tier colour, and three countdown tiles (months, weeks, days); on the day itself one orange "Race day" bar. Wide web: the 720 px reading column.
- Contrast: `onTierX` on `tierX` checked in both themes by `src/features/races/domain/races.test.ts` (>= 4.5:1).

## Brand assets

`assets/brand/trainhive-mark.svg` is the source vector for the mark (hexagon holding a pack of three hexagons). The web icons (`public/icons/`, `public/icon.png`, both favicons) and the native icon, adaptive icon (foreground, background, monochrome) and splash image in `assets/images/` are exports of it. The adaptive foreground keeps the mark inside the Android safe circle.

## Not yet verified

The new design was checked in a browser against a local stand-in backend (light and dark, 360 px and wide), not on an Android or iOS device: fonts, status bar over the hero, icon and splash, large text and screen readers need a device check with a new build.

## Community logo and accent colour

- `AccentProvider` (`src/ui/theme`) wraps the signed-in area with the active community's `accent`; `useTheme()` then returns a palette whose `primary`, `onPrimary`, `primarySoft` and `onPrimarySoft` come from the preset (`src/ui/theme/accents.ts`: teal default, blue, green, purple, magenta, navy). Everything else (status colours other than those derived from primary, race tiers, the navy hero, Ember Orange) stays. `accents.test.ts` checks, per preset and theme: onPrimary on primary and onPrimarySoft on primarySoft >= 4.5, primary on page and cards >= 4.5, primary against the progress track >= 3, every status label >= 4.5.
- `CommunityLogo` (`src/features/communityAppearance`): rounded square (radius 22% of the size) with the image (`expo-image`, `cover`), or the community's initials while there is none; 40 px on the Home hero beside the community name (white placeholder on navy), 56 px on the Community tab card, 96 px on the settings screen.
- "Logo and colour" (`/community-appearance`, organizers, Community tab shortcuts): logo preview with Choose / Remove, the six colours as radio chips (disc + name, check on the selected one), a live preview (primary and secondary button, progress bar) rendered with the chosen accent, then Save. Wide web: the 720 px reading column.

## +1 guests and the going list

- Tokens `guest` / `onGuest` (light #D4A017 / #14263D 6.43:1, dark #E8B931 / #0D1A2B 9.51:1): the golden "+1" badge (`GuestBadge`, `src/features/goingList/components`), always with the text "+1".
- Event details, my answer card: when I am going, "Bring a +1" (secondary, plus icon) opens a name field ("Your guest's name", helper: organizers see it and may share the going list with the venue) with Cancel / Save. Saved: a card with the +1 badge, the name, "takes a place and leaves with you", Change name / Remove +1. When no place is left: the button is disabled with "No place is left for a guest." The answer card counts people (members + guests) for events without a minimum and adds "Including N guests (+1)".
- Organizers: "Going list" button on the event details (not for cancelled events) → `/trainings/[id]/going`: counts ("12 people: 10 members and 2 guests", places taken against the maximum, when it was updated), Copy list / Share, Download CSV, a reminder to share only with people who need it, then the list: members by name, each guest right after their member, indented with a golden left edge, the +1 badge and "+1 to <member>". Wide web: the 720 px reading column.
