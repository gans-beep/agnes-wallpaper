# Anime Content Studio Agent Guide

## Project Summary

Next.js 16 App Router application for producing low-cost, high-quality 9:16 anime live-action images and short videos. The UI is Chinese-first. Provider API keys stay in browser localStorage and are sent only with individual requests.

## Commands

- Install: `npm install`
- Dev: `npm.cmd run dev`
- Test: `npm.cmd run test`
- Lint: `npm.cmd run lint`
- Build: `npm.cmd run build`
- Start: `npm.cmd run start`

PowerShell blocks `npm.ps1` on this machine, so prefer `npm.cmd`.

## Architecture Map

- `src/app/page.tsx`: thin studio workflow composition.
- `src/app/api/generate-image/route.ts`: validated unified image Provider endpoint.
- `src/app/api/generate-video/route.ts`: validated create/status video task endpoint.
- `src/lib/providers/types.ts`: stable shared request/result contracts.
- `src/lib/providers/catalog.ts`: capabilities and dated CNY estimates.
- `src/lib/providers/image.ts`: Wan, Seedream, Agnes/OpenAI-compatible image adapters.
- `src/lib/providers/video.ts`: Wan, Seedance, CogVideoX, Agnes video adapters.
- `src/lib/prompts/*`: independent image and video prompt builders.
- `src/lib/useCandidateGeneration.ts`: four-image candidate workflow.
- `src/lib/useVideoGeneration.ts`: async video polling and gallery updates.
- `src/lib/referenceStore.ts`: IndexedDB reference images.
- `src/lib/galleryStore.ts`: IndexedDB production task records and legacy migration.
- `src/components/ReferenceInputs.tsx`: identity/outfit/scene reference roles.
- `src/components/VideoDirector.tsx`: movement controls, capability warnings, budget gate.

## Important Behaviors

- Reference images have explicit roles: `identity`, `outfit`, `scene`.
- Image prompt and video prompt are separate; do not reuse static image prose as motion direction.
- Default production funnel is 4 draft images, manual selection, then one 5-second video.
- Cost values are estimates dated 2026-07-11, not billing guarantees.
- Wan and Seedance currently require a public HTTPS first-frame URL; CogVideoX accepts Base64.
- Seedance 2.0 rejects direct real-person face references; keep the capability warning.
- Existing `agnes_api_key` and `agnes_image_provider` localStorage values migrate once to `agnes_studio_providers`.

## Conventions

- Keep UI text Chinese.
- Use existing Tailwind utilities; do not add a component library casually.
- Never log or persist Provider keys on the server.
- Validate request fields, file sizes, capabilities and external URLs at route boundaries.
- Treat Provider responses as untrusted and normalize inside adapters.
- Add a failing test before changing prompt, cost, capability, migration or response logic.
- Run tests and production build after every behavior slice.

## Known Gotchas

- Real visual quality requires live Provider A/B tests; mocked responses and builds cannot prove image quality.
- Provider image/video URLs can expire. Download successful outputs promptly.
- Browser UI runtime verification requires Chrome DevTools MCP, which may not be configured locally.
- Next 16 no longer provides `next lint`; `npm.cmd run lint` runs TypeScript validation, while tests and the production build remain hard gates.
