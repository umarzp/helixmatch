# HelixMatch

**One Search. Multiple Matches.**

HelixMatch is an AI-powered mobile accessories compatibility finder built for mobile retailers, accessory sellers, wholesalers, and consumers. It uses the `@google/genai` SDK with live Google Search grounding to research cross-brand smartphone back case and screen guard compatibility in real time, without any persistent database or hardcoded compatibility tables.

## Features

- **Live Variant Identification**: Disambiguates smartphone release years, 4G/5G editions, regional variants (prioritizing Indian-market devices while supporting worldwide models), and manufacturer model numbers.
- **Multi-Query Google Search Grounding**: Executes multiple targeted live web searches per request across manufacturer specification sheets, e-commerce listings, and wholesale accessory catalogues.
- **Back Case Compatibility Engine**: Analyzes height, width, thickness, body shape, corner radius, camera island layout, flash, buttons, fingerprint sensor, ports, and case rigidity (Flexible TPU vs Silicone vs Rigid Hard Case).
- **Screen Guard Compatibility Engine**: Analyzes display size, aspect ratio, flat vs curved glass, notch/punch-hole position, bezel geometry, and separately evaluates Clear Tempered Glass, Full-Coverage Glass, Black-Border Glass, Privacy Glass, and Hydrogel protectors.
- **Verified Reference Photography**: Resolves real front and rear reference photographs from grounded manufacturer/spec pages and Wikimedia Commons (plus optional Google Custom Search or Serper Image API) with proportion-preserving display (`object-fit: contain`), graceful fallbacks, and clickable source attribution.
- **Evidence-Based Classifications**: Categorizes every match as `VERIFIED FIT`, `SUPPLIER CONFIRMED`, `POSSIBLE FIT`, `NOT COMPATIBLE`, or `INSUFFICIENT EVIDENCE` with clickable grounded web citations.
- **Side-by-Side Comparison & Filters**: Highlights matching specs in green and differences in red, with Grid/List view and filters for brand scope, status, market region, and accessory subtype.

## Environment Variables

Copy `.env.example` to `.env` (or configure in AI Studio **Settings > Secrets**):

- `GEMINI_API_KEY` *(Required)* — Server-side Gemini API key used for `@google/genai` calls with Google Search grounding.
- `PORT` *(Optional, defaults to `3000`)* — Express server listening port.
- `GOOGLE_CSE_API_KEY` & `GOOGLE_CSE_CX` *(Optional)* — Google Custom Search JSON API credentials for enhanced reference photo retrieval.
- `SERPER_API_KEY` *(Optional)* — Serper Image Search API key as an alternative image search provider.

## Local Development

```bash
npm install
npm run dev
```

The server starts on `http://localhost:3000` with Vite middleware in development mode.

## Production Build & Deployment

```bash
npm run build
NODE_ENV=production npm start
```

Type-check with:

```bash
npm run lint
```
