# FrameFind — free Drive link to QR selfie search

FrameFind turns a public Google Drive event folder into a QR code. Guests scan it, take a selfie, and see likely matching event photos. Face matching happens in the guest’s browser; selfies and face descriptors are not sent to the API.

## Free hosting layout

- **Website:** GitHub Pages at `https://sathish0910.github.io/framefind-photo-search/`.
- **API:** Cloudflare Workers Free, using the included `worker.js` and `wrangler.toml`.
- **Photo storage:** your existing Google Drive folder.

Cloudflare currently lists 100,000 Worker requests per day on its free plan. Limits and terms can change; this is intended for personal/hobby use. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Workers builds from GitHub](https://developers.cloudflare.com/workers/ci-cd/builds/).

## Set up the free API

1. Create a Google Cloud project, enable the **Google Drive API**, and make an API key restricted to the Drive API. Keep the key private; add it to the Cloudflare Worker as a secret, never to this GitHub repository.
2. Create a free Cloudflare account. In **Workers & Pages**, choose **Create application → Import an existing Git repository**, connect the `sathish0910/framefind-photo-search` repository, and deploy the Worker. Use the repo root; `wrangler.toml` identifies `worker.js` and names the Worker `framefind-api`.
3. In the Worker’s **Settings → Variables and Secrets**, add:
   - Secret `GOOGLE_DRIVE_API_KEY`: the restricted Google API key.
   - Secret `EVENT_TOKEN_SECRET`: a long, random value. Do not reuse the Google key.
   - Variable `APP_ORIGIN`: `https://sathish0910.github.io`
   - Variable `APP_PUBLIC_URL`: `https://sathish0910.github.io/framefind-photo-search/`
   Save and redeploy after adding them.
4. Copy the Worker’s `https://…workers.dev` URL. Set `window.FRAMEFIND_API_BASE` in `config.js` to that URL, commit the change to `main`, and wait for GitHub Pages to publish it.
5. Share the Drive event folder as **Anyone with the link — Viewer**. Paste that folder link into FrameFind and select **Generate QR code**.

Each generated event URL expires after 24 hours. Generate a new QR for later use. Since the Drive folder is link-shared, anyone who receives its QR can access the folder’s images.

## Local API

`server.js` is retained for local Node.js development. It needs Node.js 20+ and the same four variables. Use `npm start` after setting them in the shell.

## Included assets and privacy

- `vendor/` contains the bundled face matching and QR libraries; `models/` contains their model weights.
- The API only lists image files from the supplied event folder and verifies each image belongs to that folder before proxying it.
- Selfie images and face descriptors stay in the guest’s browser. Matching is approximate; lighting, angle, and image quality affect results.
- Never commit API keys or event-token secrets.
