# Agnes WallPaper Agent Guide

## Project Summary

This is a Next.js 14 App Router application for generating AI wallpapers with Agnes AI and optional OpenAI-compatible image/text providers. The UI is Chinese-first and stores user API keys only in the browser.

## Commands

- Install dependencies: `npm install`
- Dev server: `npm.cmd run dev` on Windows PowerShell, or `npm run dev` in shells that allow npm scripts
- Production build: `npm.cmd run build`
- Production start: `npm.cmd run start`
- Lint: `npm.cmd run lint`

PowerShell on this machine blocks `npm.ps1`, so prefer `npm.cmd ...` unless execution policy has been changed.

## Architecture Map

- `src/app/page.tsx`: main client app, generation workflow, local state, gallery state, prompt library, XP state.
- `src/app/api/generate-prompt/route.ts`: server route for prompt enhancement.
- `src/app/api/generate-image/route.ts`: server route for image generation.
- `src/app/api/generate-video/route.ts`: server route for Agnes video task creation and polling.
- `src/lib/agnes.ts`: OpenAI-compatible Agnes client, provider types, prompt generation, image response extraction, video polling.
- `src/lib/galleryStore.ts`: IndexedDB storage for generated images, because base64 images exceed localStorage limits.
- `src/lib/useLocalStorage.ts`: hydration-safe localStorage hook.
- `src/lib/experience.ts`: XP and level calculation.
- `src/lib/promptTechniques.ts` and `src/lib/topics.ts`: prompt helper content shown in the UI.
- `src/components/*`: presentation and workflow components.

## Important Behaviors

- API keys are not stored server-side. They are saved in browser `localStorage` and sent to API routes per request.
- Generated gallery items are stored in browser IndexedDB under database `agnes-wallpaper`, store `gallery`.
- Prompt library and XP stats are stored in browser `localStorage`.
- Image generation accepts either Agnes (`AGNES_BASE_URL`) or a user-configured OpenAI-compatible provider.
- `generateImage` normalizes many provider response shapes: URL, data URL, raw base64, OpenAI `data[0].b64_json`, provider `image_url`, and chat-style markdown image content.
- Remote generated image URLs are fetched server-side and converted to data URLs when possible, so download/display does not depend on expiring provider links.

## Conventions

- Keep UI text Chinese unless the surrounding file establishes otherwise.
- Prefer existing Tailwind utility style; do not introduce a component library casually.
- Keep provider secrets in request payloads or browser storage only; do not write them to files or logs.
- When adding API routes, validate required request fields and return JSON errors with appropriate status codes.
- When changing image/provider logic, test Agnes fallback and custom provider flows separately.
- Use `rg --files -g '!node_modules'` for repository maps. The local `node_modules` tree is large.

## Known Gotchas

- The directory currently may not be initialized as a Git repository. Check with `git status` before assuming history exists.
- README and source are UTF-8 Chinese. If PowerShell shows mojibake, read with `Get-Content -Encoding UTF8`.
- `.env.local.example` exists, but the current app flow does not read `AGNES_API_KEY` from the environment; users configure keys in the UI modal.
- Video export in `LiveWallpaper` depends on browser `MediaRecorder` support. MP4 is attempted first, then WebM.
- `next lint` can be version-sensitive because the project uses Next 14.2.5.

