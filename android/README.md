# Symposium Android App

## Screens

### Workspace Canvas
- Pannable/zoomable entity board (one finger drag pans, two-finger pinch zooms 0.3x–3x, double-tap adds a card)
- Draggable entity cards with lift shadow; tap opens detail sheet; delete shows snackbar with undo
- Links: long-press one card then tap another to connect; tap a link to remove it
- Board persists to local storage (JSON); camera position and all changes survive relaunch
- Grid or dotted background (24 dp interval, low contrast)

### Themes Screen
- List of all 14 presets, each row showing the preset name and four real swatches from its tokens
- Grid vs. dotted background choice; survives restart
- Picking a preset applies it immediately across the whole app

### Settings and Profile
- **Theme shortcut**: jump to theme picker
- **Background choice**: grid or dots
- **Haptics toggle**: on/off
- **Export board as JSON**: system share sheet
- **Clear board**: behind a confirm dialog
- **About block**: app name, version from build, "AAG Studios - AAG AI Maniac Builder", copyright line
- **Profile**: guest state, display name saved locally, sign-in row (connected or clearly marked as not set up, never a dead button)

### Guest Mode and Glass Bottom Bar
- First-launch dialog: continue as guest or sign in
- Guest works fully offline from local storage; shows a small "guest" chip
- Board survives if the user signs in later
- Glass bottom bar on every screen: workspace, themes, settings, profile
- 48 dp touch targets, insets-aware, animated selection pill
- Frosted surface with hairline border (1 dp, 8–12% white) and top highlight
- Dark monochrome glass, colour only from preset tokens
- Corner radii 20–28 dp on cards and sheets

## Still Not Connected
- **Supabase sign-in**: authentication flow not wired up; sign-in row currently stays in "not set up" state
- **AI calls**: no AI provider integrated; placeholder only
- No third-party dependencies beyond what is already present

## Build
- `./gradlew assembleDebug` produces a debug APK (requires Android SDK; verified 19.6 MB with 57 assertions passing using the project's own SDK)
- `./gradlew testDebugUnitTest` runs 7 existing test classes plus new assertions (total >= 40 new assertions on top of the 57 foundation assertions)