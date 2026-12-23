import type { LegalConfig } from '../config';
import {
  FEATURES,
  LEGAL_DOC_TITLES,
  LEGAL_LAST_UPDATED,
  MINIMUM_AGE,
  PRIVACY_VERSION,
  RETENTION,
  SUPERVISORY_AUTHORITY,
  type LegalFeatures,
} from '../constants';
import type { LegalDocument } from './types';

/**
 * The Privacy Notice (Art. 13 GDPR), in plain English. A draft: it is to be
 * reviewed by a lawyer before launch (see LEGAL_REVIEWED). The controller's
 * identity comes from `config` only. Only features that exist are described: a section
 * about a later-phase feature appears only when its flag in `features` is true.
 */
export function buildPrivacyNotice(
  config: LegalConfig,
  features: LegalFeatures = FEATURES,
): LegalDocument {
  const optionalConsents =
    features.demographics || features.emergencyContact || features.workoutLogs;
  return {
    kind: 'privacy',
    title: LEGAL_DOC_TITLES.privacy,
    version: PRIVACY_VERSION,
    lastUpdated: LEGAL_LAST_UPDATED,
    intro:
      'This notice explains what TrainHive does with your information, why, who can see it, how long we keep it and what your rights are. We wrote it to be read, not to hide things.',
    sections: [
      {
        id: 'controller',
        heading: 'Who is responsible for your data',
        blocks: [
          {
            type: 'paragraph',
            text: 'The controller (the person or organization that decides how your data is used) is:',
          },
          {
            type: 'facts',
            rows: [
              { label: 'Name', value: config.controllerName },
              { label: 'Address', value: config.controllerAddress },
              { label: 'Privacy contact', value: config.privacyEmail },
            ],
          },
          {
            type: 'paragraph',
            text: 'The organizers of your community use TrainHive to run their training group. They are users of the service, not separate controllers of the platform, and they are bound by the Terms of Use to handle member information only for running their community.',
          },
        ],
      },
      {
        id: 'what-we-collect',
        heading: 'What we collect, why, and on what legal basis',
        blocks: [
          {
            type: 'paragraph',
            text: 'We collect only what the app needs. Each line below says what the data is, what it is for and the legal basis (the reason the law allows us to use it).',
          },
          {
            type: 'facts',
            rows: [
              {
                label: 'Anonymous account, community membership and role',
                value:
                  'To run the service and decide what you may see and do. Basis: contract (providing TrainHive to you).',
              },
              {
                label: 'Display name',
                value:
                  'So members of your community can recognize each other. Basis: contract. Use a nickname if you prefer.',
              },
              {
                label:
                  'Answers to event invitations (RSVP), attendance records and the change history of attendance',
                value:
                  'To plan events and record who took part. Basis: contract, and the legitimate interest of the community in keeping an attendance history. You may object to this at any time (see your rights below).',
              },
              features.eventPosts
                ? {
                    label: 'Announcements, posts, comments and replies in event discussions',
                    value:
                      "Organizers write posts under an event. Members and organizers can write comments on an event and reply to posts and comments (one level). Each post, comment or reply is stored with its text, its date and its author, and is shown with the author's display name. Members (not organizers) can choose \"Post anonymously\" for a comment or reply: other members and organizers then see a nickname for that event instead of your name, for example \"Sleepy Capybara\", and you get a different nickname on each event. We still store who wrote an anonymous comment or reply, in a separate internal record that no member or organizer can read, so that you can delete it, so that it is deleted with your account, and to limit abuse (at most 10 anonymous comments or replies per person per event per hour). The person who operates the database can technically see who wrote it. It is used so members can talk about events. Basis: contract. Please keep health details and other people's private information out of posts, comments and replies.",
                  }
                : {
                    label: 'Announcements organizers publish',
                    value:
                      'The text of announcements that organizers publish to their community, so members can read them. Basis: contract.',
                  },
              {
                label: 'Names of +1 guests',
                value:
                  "When you are going to an event you can bring one guest (+1) and write their name. We store that name with your answer for that event. The organizers of the community see it in the event's going list; other members do not. The guest takes a place when the event has a maximum number of participants. Please tell your guest that you are adding their name, and that the organizers may pass the list to the venue (see below). The name is deleted when you remove it, when you stop going, when the event is deleted and when your account is deleted. Basis: the legitimate interest of you and the organizers in planning who comes, including your guest.",
              },
              {
                label: 'Community name, logo and colour',
                value:
                  "Organizers set their community's name, time zone, logo and accent colour. The logo is an image file kept in a private storage area that only the community's active members can open, and every member sees it in the app. Organizers should not use a logo that shows people. Basis: contract. Replacing or removing the logo deletes the old file. When a community is deleted, nobody can open its logo any more; the file itself is removed from storage by the operator.",
              },
              {
                label: 'Push notification token, notification settings and in-app notifications',
                value:
                  'To deliver reminders and updates. Push messages need your consent (and the permission of your phone). In-app notifications are part of the service. Basis: consent for push, contract for in-app notifications.',
              },
              ...(features.accountLinking
                ? [
                    {
                      label: 'Email address (optional)',
                      value:
                        'Only if you choose to add it (Profile, then Secure your account): your email address. It is used only to let you sign in again on another device and to send you sign-in codes. It is held by our authentication provider together with your account; it is never shown to other members or organizers and is not copied into the TrainHive community data. Basis: your consent, which you give by adding it. It is kept until you delete your account. Without an email nothing changes: your account stays anonymous.',
                    },
                  ]
                : []),
              ...(features.googleSignIn
                ? [
                    {
                      label: 'Google login (optional)',
                      value:
                        'Only if you choose Continue with Google: Google gives our authentication provider your email address, your name, the address of your profile picture and an identifier of your Google account. TrainHive uses them only to sign you in; your Google name and picture are not shown to anyone in TrainHive and are not copied into the community data. Google learns that, and when, you sign in to TrainHive and handles that under its own privacy policy. Basis: your consent, which you give by choosing it. The data is kept until you delete your account.',
                    },
                  ]
                : []),
              ...(features.demographics
                ? [
                    {
                      label: 'Birth year and gender (optional)',
                      value:
                        'Only if you choose to give them, to give your organizers approximate group totals about the community (for example how many members are in each age band). Basis: your explicit consent, which you can withdraw at any time. They are kept until you withdraw your consent, clear them or delete your account.',
                    },
                  ]
                : []),
              ...(features.emergencyContact
                ? [
                    {
                      label: 'Emergency contact and T-shirt size (optional)',
                      value:
                        "Only if you choose to give them: the name, phone number and relationship of a person to contact in an emergency, and your T-shirt size. They are used for safety at events and for race kits. The emergency contact is another person: please tell them you gave their details. Basis: your explicit consent, which you can withdraw at any time. They are kept until you withdraw your consent, clear them or delete your account; organizers can no longer see them once you leave a community.",
                    },
                  ]
                : []),
              ...(features.workoutLogs
                ? [
                    {
                      label: 'Workout logs (optional)',
                      value:
                        "Only if you choose to save them, after an event you took part in: exercises (names, repetitions and weights), distance, time, pace and notes, together with the title, date and type of the event. They are used to show you your own history and totals, and to give organizers rounded community totals. Because this can reveal health-related information, we treat it as special-category data. Basis: your explicit consent, which you can withdraw at any time. They are kept until you delete them, withdraw your consent or delete your account.",
                    },
                    {
                      label: 'Personal records (part of your workout logs)',
                      value:
                        'Your best running times (5 km, 10 km, half marathon and marathon) and your longest distance are computed from your own run and race logs whenever you open them; nothing extra is stored for them. Lift records (the heaviest weight for 1, 2 or 3 repetitions of deadlift, bench press, back squat, front squat, strict press and push press) come only from sets you confirm as a maximal effort after saving a strength log: we then store the lift, the repetitions, the weight, the event and when you confirmed it. Records are your own entries, not verified or official results. They are used only to show you your own records, under the same explicit consent as your workout logs (confirming a set needs it).',
                    },
                  ]
                : []),
              {
                label: 'Technical data held by our providers',
                value:
                  "Internet addresses and server logs created when your device talks to our providers. Our hosting providers keep these technical logs for a limited time, according to their own settings. Basis: the providers' legitimate interest in running and securing their services, covered by their data processing terms with us.",
              },
            ],
          },
          {
            type: 'paragraph',
            text: 'We do not collect your precise location, your contacts, advertising identifiers or payment details, and we do not collect data from children.',
          },
        ],
      },
      {
        id: 'who-sees',
        heading: 'Who can see your data',
        blocks: [
          {
            type: 'list',
            items: [
              'Members of your community see your display name and, in event pages, whether you said you are going.',
              "Organizers of your community can change members' roles and remove a member from the community. A member can also leave at any time. Removed and departed members lose access, and their attendance history stays in the community's records. Removal is final for that account: a removed member cannot rejoin that community with an invitation code.",
              'Organizers of your community also see your membership, your RSVPs and your attendance records.',
              "Organizers can copy, share or download an event's going list (the display names of the members going and the names of their +1 guests, nothing else) and give it to people who need it for that event, for example the venue or the race organizer for entry or bookings. They then pass it on outside TrainHive, and the venue's own privacy rules apply to it there.",
              ...(features.emergencyContact
                ? [
                    'If you gave them, your emergency contact (name, phone number, relationship) and T-shirt size are visible to the organizers of the communities you belong to, for safety at events and for race kits. Other members cannot see them. You can clear them at any time.',
                  ]
                : []),
              ...(features.demographics
                ? [
                    'Organizers never see your birth year or gender next to your name, and never as an individual answer. They see only approximate group totals for the whole community, rounded to the nearest 5, and only once at least 20 members have answered that question. Groups of fewer than 5 people are hidden, and TrainHive also hides a larger group when showing it would reveal a smaller one. Even so, an organizer who watches the numbers change over time, or who controls who joins, may be able to work out something about a few people.',
                  ]
                : []),
              ...(features.eventPosts
                ? [
                    "The posts, comments and replies in an event's discussion are visible to the active members of that community, with the author's display name. For an anonymous comment or reply, other members and organizers see only the nickname and never who wrote it. Organizers can delete any post, comment or reply, anonymous ones included, and you can delete your own comments and replies, anonymous ones included. Anonymity does not protect a comment from removal: organizers and the operator of TrainHive can remove anything that breaks the terms. Members who have left or were removed can no longer read the discussion.",
                  ]
                : []),
              ...(features.workoutLogs
                ? [
                    'Your workout logs are private to you: no member and no organizer can see an individual log. Organizers see only approximate community totals (for example the total distance and the number of sessions logged), and only once at least 20 members have contributed to the period shown. The values are rounded and approximate. The totals count only members who are still in the community and have agreed to workout logs. You can delete a log at any time. Your personal records are private to you as well: no member and no organizer can see them, and no community total uses them.',
                  ]
                : []),
              ...(features.accountLinking
                ? [
                    'The email address you add is not visible to members or organizers. It is processed by our authentication provider only, which sends you the sign-in codes.',
                  ]
                : []),
              'We do not sell your data and we do not share it for advertising.',
            ],
          },
        ],
      },
      {
        id: 'recipients',
        heading: 'Companies that process data for us',
        blocks: [
          {
            type: 'paragraph',
            text: 'We use these processors (companies that handle data on our behalf and under our instructions):',
          },
          {
            type: 'list',
            items: [
              features.accountLinking
                ? 'Supabase: database, authentication (including your email address if you add one, and the sending of sign-in codes) and server functions. All TrainHive data is stored there.'
                : 'Supabase: database, authentication and server functions. All TrainHive data is stored there.',
              'Expo (push notification service) and Google Firebase Cloud Messaging: delivery of push messages. They receive your push token and the text of the notification.',
              ...(features.webPush
                ? [
                    'The push service of your browser (run by Google, Apple, Mozilla or Microsoft), only if you turn on push notifications in the web app: delivery of push messages. It receives the push address of your browser; the text of the notification is encrypted so that it cannot read it.',
                  ]
                : []),
              'The hosting provider of the web version of TrainHive: serves the website files.',
              ...(features.googleSignIn
                ? ['Google, only if you choose Continue with Google: confirms who you are when you sign in.']
                : []),
            ],
          },
          ...(features.eventPosts
            ? [
                {
                  type: 'paragraph' as const,
                  text: 'A push notification about a new post (sent to members who answered that they are going) or a new reply (sent to the author of the post or comment that was answered) contains the first 200 characters of its text, and for a reply the name of the person who wrote it, or the nickname if the reply is anonymous. New comments do not send any notification, so an anonymous comment does not notify the community. The text can appear on the lock screen of your phone, and Expo and Google receive it. You can turn push notifications off at any time.',
                },
              ]
            : []),
          ...(features.workoutLogs || features.emergencyContact
            ? [
                {
                  type: 'paragraph' as const,
                  text: `Notification texts never contain ${
                    features.workoutLogs && features.emergencyContact
                      ? 'workout data or emergency contact details'
                      : features.workoutLogs
                        ? 'workout data'
                        : 'emergency contact details'
                  }.`,
                },
              ]
            : []),
        ],
      },
      {
        id: 'transfers',
        heading: 'Transfers outside the European Economic Area',
        blocks: [
          {
            type: 'paragraph',
            text: "Expo and Google may process push notification data outside the European Economic Area, including in the United States. Where this happens it relies on safeguards required by the GDPR, such as the European Commission's standard contractual clauses or the EU-US Data Privacy Framework. You can avoid this completely by not turning on push notifications: everything still appears inside the app.",
          },
        ],
      },
      {
        id: 'retention',
        heading: 'How long we keep data',
        blocks: [
          {
            type: 'list',
            items: [
              `In-app notifications: deleted once they are more than ${RETENTION.readNotificationsDays} days old if you have read them, and once they are more than ${RETENTION.unreadNotificationsDays} days old if you never read them.`,
              `Records of failed code attempts (used to stop guessing): deleted once they are more than ${RETENTION.failedAttemptsHours} hours old. The clean-up runs once a day, so a record can stay for up to about two days.`,
              'Push device identifiers (tokens): deleted when you withdraw your push consent (Profile, then Privacy), when you delete your account, when a device stops working, within 30 days, and when a device has not been used for 9 months. The "Push notifications" switch in the notification settings only stops pushes from being sent: it does not delete the identifier. Withdrawing the consent does.',
              `Account data (name, membership, RSVPs, +1 guest names, attendance${features.eventPosts ? ', posts, comments' : ''}${optionalConsents ? ', optional data you gave' : ''}, your consent records): kept until you delete your account. When you delete it, attendance counts and the attendance change history stay without your name or identifier.`,
              ...(features.accountLinking
                ? [
                    'Email address (if you added one): kept until you delete your account, which deletes it with the rest. TrainHive has no separate way to remove only the email: to remove it, delete your account.',
                  ]
                : []),
              ...(features.googleSignIn
                ? [
                    'Google login data (if you chose Continue with Google): kept until you delete your account, which deletes it with the rest. Deleting your TrainHive account does not delete your Google account; you can also remove TrainHive from the list of connected apps in your Google account.',
                  ]
                : []),
              ...(features.demographics
                ? ['Birth year and gender: kept until you withdraw your consent (which deletes them), clear them yourself or delete your account.']
                : []),
              ...(features.eventPosts
                ? [
                    'Event discussions: posts, comments and replies are kept until they are deleted (new ones can be written until 30 days after the event). A deleted post, comment or reply keeps no text. If you leave a community, or are removed, your posts, comments and replies stay in its discussions (anonymous ones stay anonymous). When you delete your account your comments and replies are deleted, anonymous ones included, together with your nicknames and with the replies other people wrote under your comments, and the posts you wrote stay without your name.',
                  ]
                : []),
              ...(features.workoutLogs
                ? [
                    'Workout logs: kept until you delete them, withdraw your consent (which deletes all of them) or delete your account. If you leave a community, your logs stay yours but no longer count in its totals.',
                    'Personal records: they go with your workout logs. A confirmed lift record is deleted when its set is no longer in the log (for example after you change the weight), when you delete the log, when you withdraw your consent to workout logs and when you delete your account. Running records disappear with the logs they are computed from.',
                  ]
                : []),
              ...(features.emergencyContact
                ? [
                    'Emergency contact and T-shirt size: kept until you withdraw your consent (which deletes them), clear them yourself or delete your account.',
                  ]
                : []),
              'Consent records are kept as proof of what you agreed to and when, for as long as your account exists.',
            ],
          },
        ],
      },
      {
        id: 'rights',
        heading: 'Your rights',
        blocks: [
          {
            type: 'paragraph',
            text: 'You have the right to: see the data we hold about you (access); correct it (rectification); have it deleted (erasure); ask us to limit its use (restriction); object to uses based on legitimate interest; receive your data in a portable format; and withdraw a consent at any time. Withdrawing a consent does not affect what was done before you withdrew.',
          },
          {
            type: 'paragraph',
            text: 'How to use them:',
          },
          {
            type: 'list',
            items: [
              optionalConsents
                ? 'Withdraw or give consent: Profile, then Privacy. Each optional consent has its own switch, and turning one off takes effect at once.'
                : 'Withdraw or give consent: Profile, then Privacy. Push notifications have their own switch, and turning it off takes effect at once.',
              'Correct your name: Profile, then Change name.',
              ...(features.accountLinking
                ? ['Add an email address so you can sign in again later: Profile, then Secure your account. To stop us holding it, delete your account.']
                : []),
              ...(features.demographics || features.emergencyContact
                ? [
                    `Correct or clear what you gave (${[
                      features.demographics ? 'birth year and gender' : null,
                      features.emergencyContact ? 'emergency contact and T-shirt size' : null,
                    ]
                      .filter((part): part is string => part !== null)
                      .join(', ')}): Profile, then About you. Withdrawing the consent in Profile, then Privacy, deletes them too.`,
                  ]
                : []),
              ...(features.workoutLogs
                ? [
                    'Change or delete your workout logs: Profile, then My workouts, then open a log. Withdrawing the consent in Profile, then Privacy, deletes all of them. See your personal records: Profile, then My workouts, then Personal bests. To remove a lift record, open its log and answer No under Max efforts.',
                  ]
                : []),
              `Download your data: Profile, then Privacy, then Download my data. You get a file with the data we hold about you${
                features.workoutLogs ? ', including your workout logs and personal records' : ''
              }. You can do this up to 10 times per hour.`,
              `Delete your account: Profile, then Privacy, then Delete my account. This deletes your profile, memberships, RSVPs and the names of your +1 guests, notifications, push devices, read markers, invitation code records, the log of your data downloads, your app activity record and consent records${
                features.demographics || features.emergencyContact ? ', your About you details' : ''
              }${features.workoutLogs ? ', all your workout logs and personal records' : ''}${
                features.eventPosts ? ', your comments and replies in event discussions (anonymous ones too) and your nicknames' : ''
              }${features.accountLinking ? ', the email address you added' : ''}, and it cannot be undone. Attendance counts and the attendance change history stay without your name or any link to you, so past statistics stay correct, and announcements you published${
                features.eventPosts ? ', posts you wrote in event discussions' : ''
              } and events you organized stay visible to your community; after you delete your account they are no longer linked to you. In a very small community these anonymous counts can still point to a person. If you are the only organizer of a community that still has other members, hand over to another organizer first (Profile, then Members). A community in which you are the only member is deleted together with your account.`,
              'Leave a community: Profile, then Leave this community. You lose access to it, and your attendance history stays in its records until you delete your account.',
              `Restrict or object to processing: contact us at ${config.privacyEmail}. Because accounts are anonymous, we can only act on a request if you can show that the account is yours, for example by creating a code inside the app when we ask${features.accountLinking ? ' or, if you linked an email, by receiving a sign-in code at that address' : ''}.`,
              'We answer within one month.',
            ],
          },
          {
            type: 'paragraph',
            text: `You also have the right to complain to the supervisory authority: ${SUPERVISORY_AUTHORITY.name}, ${SUPERVISORY_AUTHORITY.website}.`,
          },
        ],
      },
      {
        id: 'security',
        heading: 'How we protect your data',
        blocks: [
          {
            type: 'list',
            items: [
              'Every table the app can read is protected by row-level security: the database itself decides who may read what. The most sensitive tables cannot be reached by the app at all.',
              'All changes go through server functions that check permissions, so the app cannot bypass the rules.',
              'Data is encrypted in transit. The app contains no administrator keys.',
              'Attendance changes are written to an audit log, and the service limits repeated attempts to guess codes.',
              'Your session on this phone is kept in the secure storage of the device where the system provides one.',
            ],
          },
          {
            type: 'paragraph',
            text: 'No system is perfectly secure. If a breach puts your rights at risk we will notify the authority and the people affected as the law requires.',
          },
        ],
      },
      {
        id: 'children',
        heading: 'Children',
        blocks: [
          {
            type: 'paragraph',
            text: `TrainHive is for people aged ${MINIMUM_AGE} or older. You confirm your age when you start. If you are younger you must not use the app, and if we learn that someone younger has an account we will delete it.`,
          },
        ],
      },
      {
        id: 'anonymous',
        heading: 'Anonymous accounts',
        blocks: [
          {
            type: 'paragraph',
            text: features.accountLinking
              ? 'TrainHive has no passwords. Your account is created on your device when you first enter an invitation code to join a community, and it is anonymous and tied to that device until you add an email address (optional). If you did not add one and you sign out, uninstall the app, clear its data or lose the phone, nobody (including us) can give the account back, and you would join again as a new member with a new invitation. If you added an email, you can sign in again on any device with a 6-digit code we send to it.'
              : 'TrainHive has no email address or password. Your account is created on your device when you first enter an invitation code to join a community, and it is tied to that device. If you sign out, uninstall the app, clear its data or lose the phone, nobody (including us) can give the account back, and you would join again as a new member with a new invitation.',
          },
          ...(features.googleSignIn
            ? [
                {
                  type: 'paragraph' as const,
                  text: 'You can also choose Continue with Google, to keep your account or to get back into it on another device. A Google login that is new to TrainHive creates a new, empty account.',
                },
              ]
            : []),
        ],
      },
      {
        id: 'tracking',
        heading: 'No analytics, advertising or tracking',
        blocks: [
          {
            type: 'paragraph',
            text: 'TrainHive contains no analytics, advertising or tracking tools, and does not build profiles about you.',
          },
        ],
      },
      {
        id: 'web',
        heading: 'Cookies and local storage on the web version',
        blocks: [
          {
            type: 'paragraph',
            text: `The web version stores only what it needs to keep you signed in: your session and a few settings, in your browser's local storage. It does not use cookies for tracking or advertising. Clearing your browser data signs you out, and an anonymous account cannot be recovered afterwards${features.accountLinking ? ' (unless you added an email)' : ''}.`,
          },
        ],
      },
      {
        id: 'changes',
        heading: 'Changes to this notice',
        blocks: [
          {
            type: 'paragraph',
            text: 'When we change this notice in a way that matters, the app shows you the new version and asks you to confirm it before you can join another community. The version and date are at the top of this page.',
          },
        ],
      },
    ],
  };
}
