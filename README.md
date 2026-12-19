# FrameFind — Drive link to QR selfie search

FrameFind makes a temporary event URL and QR code from one Google Drive folder link. Guests scan the QR, take a selfie, and see event photos that may match their face. Face matching runs in the guest’s browser. Selfies and face descriptors are not sent to the server.

## What is included

- A GitHub Pages-ready website. Setup asks only for a Google Drive folder link; Generate QR code creates the temporary link automatically.
- Bundled face-api.js, QR code library, and face detection/landmark/recognition model files in vendor/ and models/.
- A small Node API that lists link-shared Drive images, serves images to the browser for local face matching, and signs temporary event URLs that expire after 24 hours.
- Render Blueprint at render.yaml for hosting the Node API separately from GitHub Pages.

## 1. Set up Google Drive access

1. Share the event folder as **Anyone with the link — Viewer**. Anyone with the QR can view that event’s photos and run a selfie search.
2. In Google Cloud, enable the Google Drive API and create an API key restricted to the Drive API. Keep this key in the API host’s environment variables. Never commit it to this public repository.

Google documents how to [list files in a publicly shared folder](https://developers.google.com/workspace/drive/api/guides/search-files) and [download Drive image content](https://developers.google.com/workspace/drive/api/guides/manage-downloads).

## 2. Host the Node API

Deploy this repository as a Node web service using render.yaml (or another Node host). Set these environment variables on the service:

- GOOGLE_DRIVE_API_KEY: the restricted key from step 1.
- APP_ORIGIN: your GitHub Pages origin, such as https://USERNAME.github.io (origin only, no repository path).
- APP_PUBLIC_URL: the full Pages address, such as https://USERNAME.github.io/REPOSITORY/.
- EVENT_TOKEN_SECRET: a long random secret. Render can generate this value from the Blueprint.

The API proxies Drive image bytes because Drive thumbnail URLs are not intended for direct use in web applications due to CORS. The server checks that requested images belong to the QR’s event folder.

## 3. Publish the website on GitHub Pages

1. In repository Settings → Pages, publish from the main branch and root folder.
2. After the API host gives you its HTTPS address, set FRAMEFIND_API_BASE in config.js to that address, for example https://framefind-api.onrender.com.
3. Commit the config.js change. The site can then create QR links and open the selfie page from a phone.

## Run locally

Requires Node.js 20+. Configure GOOGLE_DRIVE_API_KEY, APP_ORIGIN, APP_PUBLIC_URL, and EVENT_TOKEN_SECRET in the server environment, then run npm start and open http://localhost:8080.

## Limits and privacy

- Event links expire after 24 hours. Generate a fresh QR for a later event/session.
- A publicly link-shared Drive folder is visible to anyone who receives its QR. Stop sharing the folder after the event if it should no longer be accessible by link.
- Face matching is approximate and depends on lighting, angle, and image quality. Review matches before sharing.
- Browser assets and model weights are included in this repository. The Google Drive API key and event token secret belong only in the API host’s environment; do not publish them.
- “Create folder” and local photo-folder controls have been removed from the setup page. Upload photos to Drive first, then paste that folder link.
