# phonon

A calm, distraction-free personal writing app for phones. Keep several writing voices, draft in a chosen voice, check the draft live against your rules, and refine those rules over time.

## Current scope (MVP)

- Local mock data only: Gmail, Google Classroom, Google Drive and Manual text are simulated sources. No sign-in, no server, no cloud storage.
- Drafts are produced by deterministic on-device logic, not an AI service.
- Everything is saved on the device and can be reset from the Voices tab.

## Layout

- `expo/` is the app (Expo Router, NativeWind, TypeScript).
- `expo/app/(tabs)/` holds the three tabs: Write, Review (Check, Rules, Update) and Voices.
- `expo/app/voice.tsx` and `expo/app/source/[id].tsx` are the voice and import-settings forms.
- `expo/lib/register/` holds the types, seed data, style check, draft generator, rule analyzer and import filters, with tests in `register.test.ts`.
- `expo/lib/store.ts` keeps the saved state.

## Local setup

```
cd expo
npm install
npm run dev
```

Run the logic tests with `bun test lib/register` from `expo/`.

## Phase 2 roadmap (placeholder)

- Google Workspace sign-in for Gmail, Drive and Classroom.
- Real imports to build each voice from the person's own writing.
