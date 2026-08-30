# OGL Campaign Studio

An internal two-stage website for turning approved product evidence into North American campaign copy, then into an exportable OGL landing page.

## Run

Use Node.js 20 or newer:

```bash
npm run dev
```

Open `http://127.0.0.1:4173`.

## GitHub Pages

Pushes to `main` publish the contents of `public/` through the Pages workflow. The Pages build is a static showcase with the complete UI, sample project, template previews, and client-side HTML export. AI analysis, product-page fetching, and image proxying require `server.mjs` and are intentionally unavailable on GitHub Pages; never put `XJJUHE_API_KEY` in browser code or repository secrets intended for the static site.

The included Ease Bra Top project works without an API key. New analysis uses one unified source box for supplied copy and up to three product-page URLs, with up to four image or video attachments alongside it. URL evidence is read only while generating and is not copied back into the form. Product images discovered in linked-page structured data are routed directly into the landing-page preview without being repeated in the source composer. Video attachments are converted to representative image frames for visual analysis; the original video is not sent as a landing-page image.

The AI integration uses the OpenAI-compatible `https://xjjuhe.site/v1/chat/completions` endpoint. Fill `XJJUHE_API_KEY` in `.env`; the key stays on the local server. The configured account's `gpt-5.5` model was verified with both text and image inputs and handles all three source types. See `API_CONFIG.md` for the Chinese setup guide.

## Output

The studio can download the approved offer brief as JSON and the rendered campaign page as a standalone HTML file with embedded images. Stage 2 includes five selectable responsive page templates: an editorial product story, a clean workwear collection edit, an immersive garden campaign, a compact motion campaign, and an evidence-led proof campaign. The current template is remembered in the browser and used for both preview and HTML export.
