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

- `src/app/page.tsx`: main client app, generation workflow, local state, gallery state, prompt library, AI-video polling.
- `src/app/api/config/route.ts`: tells the client whether a platform AGNES_API_KEY is configured server-side.
- `src/app/api/generate-prompt/route.ts`: server route for prompt enhancement.
- `src/app/api/generate-image/route.ts`: server route for image generation.
- `src/app/api/generate-video/route.ts`: two-step video route (`action: 'create'` returns taskId, `action: 'status'` checks once; the client polls every 5s).
- `src/lib/agnes.ts`: OpenAI-compatible Agnes client, provider types, prompt generation, image response extraction, video task create/status.
- `src/lib/platform.ts`: platform-key resolution (env `AGNES_API_KEY` fallback) and in-memory per-IP daily quotas used when the platform key pays.
- `src/lib/galleryStore.ts`: IndexedDB storage for generated images, because base64 images exceed localStorage limits.
- `src/lib/useLocalStorage.ts`: hydration-safe localStorage hook.
- `src/lib/topics.ts`: topic seeds shown in the UI.
- `src/components/*`: presentation and workflow components. `LiveWallpaper.tsx` does free client-side animated-wallpaper export (mp4/webm via MediaRecorder, GIF via gifenc).

## Important Behaviors

- Two key modes: BYOK (user key in browser `localStorage`, sent per request) or platform mode (`AGNES_API_KEY` in `.env.local`; requests without a client key fall back to it and consume per-IP daily quotas from `src/lib/platform.ts`).
- Generated gallery items are stored in browser IndexedDB under database `agnes-wallpaper`, store `gallery`.
- Prompt library is stored in browser `localStorage`.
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

- README and source are UTF-8 Chinese. If PowerShell shows mojibake, read with `Get-Content -Encoding UTF8`.
- `AGNES_API_KEY` in `.env.local` enables platform mode (server pays, per-IP quotas apply). Without it, users configure keys in the UI modal.
- Video export in `LiveWallpaper` depends on browser `MediaRecorder` support. MP4 is attempted first, then WebM. GIF export uses `gifenc` and needs no browser codec.
- The Agnes image API returns HTTP 400 for violent wording in prompts (not for copyrighted names); the prompt-enhancement system prompt already rewrites fights as "standoffs".
- `next lint` can be version-sensitive because the project uses Next 14.2.5.

