# Website to app screen map (pass 1)

Source of truth for UI/UX: `main` branch of Ayush-Ashutosh-Gupta/Test (Next.js website).
App target: `app` branch (Kotlin/Compose Android app). App must be a native port of the website, not a separate look.

## Website routes -> app screens

| Website route | Website component | App composable | App file |
|---|---|---|---|
| `/` | `src/app/(app)/page.tsx` (Home) | Welcome / home screen (not yet split; currently auth-first) | `ui/auth/AuthScreen.kt` (entry), `ui/SymposiumRoot.kt` |
| `/workspace` | `src/components/workspace/workspace-screen.tsx` | `WorkspaceScreen` | `ui/workspace/WorkspaceScreen.kt` |
| `/workspace/[id]` | `src/components/workspace/detail-screen.tsx` | `DetailScreen` | `ui/detail/DetailScreen.kt` |
| `/workspace` new entry | `src/components/workspace/entity-editor.tsx` | `NewObservationScreen` | `ui/newentry/NewObservationScreen.kt` |
| `/playground` + `/graph` | `src/components/canvas/canvas-screen.tsx` + `playground-screen.tsx` | `PlaygroundScreen` + `CanvasSection` | `ui/playground/PlaygroundScreen.kt`, `ui/playground/CanvasSection.kt` |
| chat (guide) | `src/components/assistant/chat-dock.tsx` | `GuideChatScreen` | `ui/chat/GuideChatScreen.kt` |
| chat (helper) | helper chat | `HelperChatScreen` | `ui/chat/HelperChatScreen.kt` |
| `/profile` | `src/components/profile/profile-screen.tsx` | `ProfileOverlay` | `ui/profile/ProfileOverlay.kt` |
| `/settings` | `src/components/settings/settings-screen.tsx` | `SettingsOverlay` | `ui/profile/SettingsOverlay.kt` |
| theme picker | `src/components/theme/theme-picker.tsx` | `ThemePresets` / theme picker (inside settings) | `ui/theme/ThemePresets.kt`, `ui/profile/SettingsOverlay.kt` |
| `/setup` | `src/app/(app)/setup/page.tsx` | `SetupScreen` | `ui/setup/SetupScreen.kt` |
| guest entry | `src/components/guest/guest-screens.tsx` | guest flows in `AuthScreen` / `WorkspaceScreen` | `ui/auth/AuthScreen.kt` |

## Shared design system (website -> app)

| Website | App |
|---|---|
| `src/app/globals.css` (tokens, glass, background) | `ui/theme/DesignSystem.kt`, `ui/theme/Theme.kt`, `ui/theme/ThemePresets.kt`, `ui/components/GlassSystem.kt` |
| `src/components/ui/button.tsx`, `card.tsx` | `ui/components/GlassSystem.kt` (GlassTile, GlassButton) |
| `src/components/layout/site-header.tsx`, `nav-links.tsx` | `ui/components` app bar + bottom nav in `SymposiumRoot.kt` |
| `src/components/experience/ambient-background.tsx` | `ui/components/AmbientBackground.kt` |
| `src/components/theme/theme-provider.tsx` | `ui/theme/Theme.kt` |

## Pass order

1. (done) This map.
2. Port shared design system: colours, type, spacing, radii, glass, background, buttons, text fields, app bar, bottom nav.
3. Port screens in order: welcome, workspace, new observation, observation detail, playground, canvas, chat, profile, settings, theme picker, then others (setup, ui demo).
4. Verify each screen by comparing app render beside website at phone width.

App screens that need a decision from Ayush: none in pass 1. Missing app screens vs website: welcome (home), canvas as separate screen, theme picker as separate screen. These are folded into existing app flows and may need splitting later.
