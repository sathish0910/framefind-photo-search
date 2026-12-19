const TTL_MS = 24 * 60 * 60 * 1000;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}

function folderInfo(link) {
  try {
    const url = new URL(link);
    if (url.hostname !== 'drive.google.com') return null;
    return {
      id: url.pathname.match(/\/folders\/([\w-]+)/)?.[1] || url.searchParams.get('id'),
      key: url.searchParams.get('resourcekey') || url.searchParams.get('resourceKey') || ''
    };
  } catch { return null; }
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
}

async function tokenFor(payload, secret) {
  const data = base64url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return data + '.' + base64url(new Uint8Array(signature));
}

async function readToken(token, secret) {
  if (!secret) throw new HttpError(503, 'Worker secret EVENT_TOKEN_SECRET is missing.');
  const [data, signature, extra] = String(token).split('.');
  if (!data || !signature || extra) throw new HttpError(404, 'Invalid event link.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('HMAC', key, fromBase64url(signature), new TextEncoder().encode(data))) throw new HttpError(404, 'Invalid event link.');
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(fromBase64url(data))); } catch { throw new HttpError(404, 'Invalid event link.'); }
  if (!payload.exp || payload.exp < Date.now()) throw new HttpError(404, 'This temporary event link expired. Generate a new QR.');
  return payload;
}

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

function resourceHeaders(pairs) {
  const value = pairs.filter(Boolean).join(',');
  return value ? { 'X-Goog-Drive-Resource-Keys': value } : {};
}

async function drive(path, env, keys = '') {
  if (!env.GOOGLE_DRIVE_API_KEY) throw new HttpError(503, 'Worker secret GOOGLE_DRIVE_API_KEY is missing.');
  const response = await fetch('https://www.googleapis.com/drive/v3/' + path, { headers: resourceHeaders(keys ? keys.split(',') : []) });
  if (!response.ok) {
    let detail;
    try { detail = (await response.json()).error?.message; } catch { /* use fallback */ }
    const hint = response.status === 403 ? ' Check that Google Drive API is enabled for this key and that this folder is shared as Anyone with the link — Viewer.' : response.status === 404 ? ' Check the folder ID and its sharing settings.' : '';
    throw new HttpError(response.status, (detail || 'Google Drive API returned ' + response.status + '.') + hint);
  }
  return response;
}

async function verifyFolder(link, env) {
  const folder = folderInfo(link);
  if (!folder?.id) throw new HttpError(400, 'Paste a valid Google Drive folder link.');
  const params = new URLSearchParams({ key: env.GOOGLE_DRIVE_API_KEY || '', fields: 'id,mimeType', supportsAllDrives: 'true' });
  const meta = await (await drive('files/' + encodeURIComponent(folder.id) + '?' + params, env, folder.key ? folder.id + '/' + folder.key : '')).json();
  if (meta.mimeType !== 'application/vnd.google-apps.folder') throw new HttpError(400, 'That Drive link is not a folder.');
  return folder;
}

async function listImages(link, env, pageToken = '') {
  const folder = folderInfo(link);
  if (!folder?.id) throw new HttpError(400, 'Paste a valid Google Drive folder link.');
  const query = "'" + folder.id + "' in parents and trashed = false and (mimeType contains 'image/' or mimeType = 'application/vnd.google-apps.folder')";
  const params = new URLSearchParams({
    key: env.GOOGLE_DRIVE_API_KEY || '', q: query, pageSize: '100', orderBy: 'name',
    fields: 'nextPageToken,files(id,name,mimeType,resourceKey)',
    supportsAllDrives: 'true', includeItemsFromAllDrives: 'true'
  });
  if (pageToken) params.set('pageToken', pageToken);
  const response = await drive('files?' + params, env, folder.key ? folder.id + '/' + folder.key : '');
  const page = await response.json();
  const items = page.files || [];
  return {
    folder,
    files: items.filter(item => item.mimeType.startsWith('image/')),
    folders: items.filter(item => item.mimeType === 'application/vnd.google-apps.folder'),
    nextPageToken: page.nextPageToken || ''
  };
}

function corsHeaders(request, env) {
  const headers = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  const origin = request.headers.get('Origin');
  if (origin && env.APP_ORIGIN && origin === env.APP_ORIGIN) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function requireOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (origin && env.APP_ORIGIN && origin !== env.APP_ORIGIN) throw new HttpError(403, 'This app origin is not allowed.');
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      requireOrigin(request, env);
      const url = new URL(request.url);

      if (request.method === 'POST' && url.pathname === '/api/events') {
        if (!env.APP_PUBLIC_URL || !env.EVENT_TOKEN_SECRET) throw new HttpError(503, 'Worker needs APP_PUBLIC_URL and EVENT_TOKEN_SECRET.');
        let body;
        try { body = await request.json(); } catch { throw new HttpError(400, 'Invalid request body.'); }
        const folderLink = String(body.folderLink || '');
        await verifyFolder(folderLink, env);
        const exp = Date.now() + TTL_MS;
        const token = await tokenFor({ folderLink, exp }, env.EVENT_TOKEN_SECRET);
        const eventUrl = new URL(env.APP_PUBLIC_URL);
        eventUrl.searchParams.set('event', token);
        return json({ eventUrl: eventUrl.href, expiresAt: new Date(exp).toISOString() }, 201, cors);
      }

      if (request.method === 'GET' && url.pathname.startsWith('/api/events/')) {
        const payload = await readToken(decodeURIComponent(url.pathname.slice('/api/events/'.length)), env.EVENT_TOKEN_SECRET);
        return json({ folderLink: payload.folderLink, expiresAt: new Date(payload.exp).toISOString() }, 200, cors);
      }

      if (request.method === 'GET' && url.pathname === '/api/photos') {
        const listed = await listImages(url.searchParams.get('folder') || '', env, url.searchParams.get('pageToken') || '');
        return json(listed, 200, cors);
      }

      if (request.method === 'GET' && url.pathname === '/api/image') {
        const folderLink = url.searchParams.get('folder') || '';
        const folder = folderInfo(folderLink);
        const id = url.searchParams.get('id') || '';
        const fileKey = url.searchParams.get('resourceKey') || '';
        let parentPath;
        try { parentPath = JSON.parse(url.searchParams.get('parentPath') || '[]'); } catch { throw new HttpError(400, 'Invalid image parent path.'); }
        if (!Array.isArray(parentPath) || parentPath.length > 20 || parentPath.some(item => !item || !/^[\w-]+$/.test(item.id) || (item.resourceKey && !/^[\w-]+$/.test(item.resourceKey)))) throw new HttpError(400, 'Invalid image parent path.');
        if (!folder?.id || !/^[\w-]+$/.test(id)) throw new HttpError(400, 'Invalid image request.');
        let expectedParent = folder.id;
        const ancestorKeys = [folder.key ? folder.id + '/' + folder.key : ''];
        for (const ancestor of parentPath) {
          if (ancestor.resourceKey) ancestorKeys.push(ancestor.id + '/' + ancestor.resourceKey);
          const ancestorParams = new URLSearchParams({ key: env.GOOGLE_DRIVE_API_KEY || '', fields: 'id,parents,mimeType', supportsAllDrives: 'true' });
          const meta = await (await drive('files/' + encodeURIComponent(ancestor.id) + '?' + ancestorParams, env, ancestorKeys.join(','))).json();
          if (meta.mimeType !== 'application/vnd.google-apps.folder' || !meta.parents?.includes(expectedParent)) throw new HttpError(403, 'Image folder is not inside this event folder.');
          expectedParent = ancestor.id;
        }
        const keys = [...ancestorKeys, fileKey ? id + '/' + fileKey : ''].filter(Boolean).join(',');
        const metadataParams = new URLSearchParams({ key: env.GOOGLE_DRIVE_API_KEY || '', fields: 'id,parents,mimeType', supportsAllDrives: 'true' });
        const metadata = await (await drive('files/' + encodeURIComponent(id) + '?' + metadataParams, env, keys)).json();
        if (!metadata.parents?.includes(expectedParent)) throw new HttpError(403, 'Image is not in this event folder.');
        const mediaParams = new URLSearchParams({ key: env.GOOGLE_DRIVE_API_KEY || '', alt: 'media', supportsAllDrives: 'true' });
        const media = await drive('files/' + encodeURIComponent(id) + '?' + mediaParams, env, keys);
        return new Response(media.body, { status: 200, headers: { ...cors, 'Content-Type': metadata.mimeType || 'application/octet-stream', 'Cache-Control': 'private, max-age=300' } });
      }

      throw new HttpError(404, 'Not found.');
    } catch (error) {
      return json({ error: error.message || 'Worker error.' }, error.status || 500, cors);
    }
  }
};
