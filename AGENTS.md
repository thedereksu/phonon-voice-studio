# Architecture

- The product is a native phone app under `expo/` (Expo Router, NativeWind); there is no web app or backend. Why: the user chose a native app, and the brief is a local-only demo.
- All data is simulated and saved on the device through `expo/lib/store.ts` (AsyncStorage); no sign-in, server or real Google connection until the user asks. Why: the brief rules them out for the MVP.
- Checking, draft generation, rule analysis and import filtering are pure functions in `expo/lib/register/` with no `react-native` imports, covered by `bun test`. Why: these rules decide what the app flags and writes, so they must be testable without a device.
- Colors come only from the tokens in `expo/global.css` mirrored in `expo/lib/theme.ts`, each with a light and a dark value. Why: dark mode must keep working on every screen.
