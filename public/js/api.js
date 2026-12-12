export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let csrfToken;
let userId;

async function send(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken ?? '' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const { message = 'Something went wrong. Please try again.', fields } = data?.error ?? {};
    throw new ApiError(response.status, message, fields);
  }
  return data;
}

// Another tab may have logged in again, which replaces the token.
async function refreshToken() {
  const data = await send('GET', userId ? '/auth/me' : '/auth/csrf');
  if (userId && data.user.id !== userId) {
    location.reload(); // a different account: never send this user's changes to it
    throw new ApiError(403, 'You are now logged in to another account.');
  }
  csrfToken = data.csrfToken;
}

export async function api(method, path, body) {
  try {
    if (method !== 'GET' && !csrfToken) await refreshToken();
    const data = await send(method, path, body).catch(async (err) => {
      if (err.status !== 403) throw err;
      await refreshToken();
      return send(method, path, body);
    });
    if (data?.csrfToken) csrfToken = data.csrfToken;
    if (data?.user) userId = data.user.id;
    return data;
  } catch (err) {
    if (err.status === 401 && userId) {
      err.message = 'Your session has ended. Copy any unsaved text, then reload the page to log in.';
    }
    throw err;
  }
}
