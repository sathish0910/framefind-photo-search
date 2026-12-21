# FrameFind by Sathish Portraits — User Manual

## What the app does

FrameFind creates a temporary guest page and QR code for a Google Drive event folder. Guests open the QR page, take a selfie or choose one from their device, and the browser compares that face with event photos. Face matching runs in the guest browser; it is approximate and may miss photos or show false matches. Guests should review results before sharing them.

## Photographer setup

1. Put event photos in a Google Drive folder. Subfolders are supported.
2. In Google Drive sharing, give the event folder and its contents **Anyone with the link — Viewer** access. Private folders cannot be scanned by guests.
3. Open FrameFind, paste the Drive folder URL, and choose **Generate QR code**.
4. Save or print the QR code and share it with guests.
5. The event link expires after **72 hours**. Generate a new QR code after it expires.

## Guest steps

1. Scan the QR code with the phone camera.
2. Allow camera access and take a clear, front-facing selfie, or choose a selfie image from the device. Either option starts the same search.
3. Keep the page open while event photos are analyzed. The page reports matches or explains file loading errors.
4. Review the returned photos. Face matching is approximate and does not prove who is pictured.

## Sharing FrameFind with a friend

A friend who only needs to use an event QR code does not need GitHub access. They need a public app URL and their event folder shared as **Anyone with the link — Viewer**.

To operate their own installation, they need their own Google Cloud project/API key, Cloudflare Worker and secrets, and a web host. Never share your Worker secrets or put keys in browser code. Invite only trusted people to a private source repository.

## Privacy and photo storage

Face search runs in the guest browser. The selfie is not intentionally saved to the FrameFind Git repository. Event photos are read from the photographer Google Drive. Do not commit guest selfies or event photos to Git: Git retains file history and is not a private photo store. If persistent storage is added, use a private service with access controls and a deletion schedule, and tell guests before collecting selfies.

## Hosting and access

The QR guest page must be publicly reachable. A separate photographer/admin area can require sign-in and an email allowlist; never put the allowlist or credentials in public source code. GitHub Pages on a free personal account requires a public repository, so making this repository private can take the current site offline. First move the app to a host that can deploy from a private repository, such as Cloudflare Pages. Even with private source, code delivered to a browser can be inspected.

A custom domain must be a registered domain you own and configure in DNS. The requested sathish.portaits spelling is not a valid registered top-level domain. Use a subdomain of a domain you own instead.

## Troubleshooting

- **Drive photo errors / HTTP 403:** confirm the event folder and nested folders/files allow link viewing, then generate a new event QR.
- **No matches:** try a sharp, well-lit selfie facing the camera. Pose, distance, lighting, and image quality can affect results.
- **Camera unavailable:** allow camera permission or choose a selfie image.
- **Event expired:** generate and share a new QR code.
- **Slow loading:** large folders and original photos take time. Keep the page open and read any reported file errors.

## Contact

- Instagram: [Sathish Portraits](https://www.instagram.com/sathish.portraits/)
- Website: [Sathish Portraits](https://sathish-portraits.onrender.com/)
