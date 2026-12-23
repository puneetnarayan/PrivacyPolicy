// Login gate for the hosted site (Vercel Routing Middleware). Runs on the
// server before any file is served, so nothing loads without signing in.
//
// The login itself is NOT in this file, because the repository is public.
// It is a salted one-way hash in the Vercel environment variable
// APP_LOGIN_HASH, written as "salt.hash" (base64url). To change the email or
// password, run:  node tools/make-login-hash.mjs   and paste the result into
// Vercel > Project > Settings > Environment Variables, then redeploy.
// Changing it also signs everyone out.
//
// This only protects the website. A downloaded copy opened from disk, or the
// desktop (Electron) version, has no login.

export const config = { runtime: 'nodejs' };

const COOKIE = '__Host-kp_session';
const SESSION_DAYS = 7;
const HASH_ITERATIONS = 100000;
const encoder = new TextEncoder();

const toBase64Url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashLogin(email, password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(email.trim().toLowerCase() + '\n' + password), 'PBKDF2', false, ['deriveBits']);
  return toBase64Url(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64Url(salt), iterations: HASH_ITERATIONS }, key, 256));
}

async function sign(text, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toBase64Url(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

async function hasValidSession(request, secret) {
  const cookies = (request.headers.get('cookie') || '').split(/;\s*/);
  const entry = cookies.find(c => c.startsWith(COOKIE + '='));
  if (!entry) return false;
  const [expires, signature] = entry.slice(COOKIE.length + 1).split('.');
  if (!/^\d+$/.test(expires) || !signature || Number(expires) < Date.now()) return false;
  return sameText(signature, await sign('session:' + expires, secret));
}

function page(message, status) {
  return new Response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Sign in — KP Astrology Analyzer</title>
<style>
  body { font-family: Arial, sans-serif; background: #f1e6ff; margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
  form { background: #fff; border: 1px solid #cbb8ee; border-radius: 10px; padding: 28px; width: 320px; max-width: 86vw; box-sizing: border-box; }
  h1 { font-size: 1.3em; margin: 0 0 18px; color: #2c3e50; }
  label { display: block; margin: 0 0 14px; color: #2c3e50; }
  input { display: block; width: 100%; box-sizing: border-box; margin-top: 4px; padding: 9px; font-size: 1em; border: 1px solid #8a7ba8; border-radius: 6px; }
  button { width: 100%; padding: 10px; font-size: 1em; font-weight: bold; color: #fff; background: #6f42b5; border: 0; border-radius: 6px; cursor: pointer; }
  button:hover { background: #5c3599; }
  p { color: #a31515; margin: 0 0 14px; }
</style></head><body>
<form method="post" action="/login">
  <h1>KP Astrology Analyzer</h1>
  ${message ? `<p role="alert">${message}</p>` : ''}
  <label>Email<input type="email" name="email" autocomplete="username" required autofocus></label>
  <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
  <button type="submit">Sign in</button>
</form></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' } });
}

function redirectHome(cookie) {
  return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': cookie, 'cache-control': 'no-store' } });
}

export default async function middleware(request) {
  const stored = process.env.APP_LOGIN_HASH;
  // Fail closed: with no login configured, nobody gets in.
  if (!stored || !stored.includes('.')) return page('Sign-in is not set up on the server yet.', 503);
  const [salt, expected] = stored.split('.');
  const { pathname } = new URL(request.url);

  if (pathname === '/logout') return redirectHome(`${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);

  if (pathname === '/login' && request.method === 'POST') {
    const form = new URLSearchParams((await request.text()).slice(0, 2000));
    const actual = await hashLogin(form.get('email') || '', form.get('password') || '', salt);
    if (!sameText(actual, expected)) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // slows password guessing
      return page('Wrong email or password.', 401);
    }
    const expires = String(Date.now() + SESSION_DAYS * 86400000);
    return redirectHome(`${COOKIE}=${expires}.${await sign('session:' + expires, stored)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`);
  }

  if (await hasValidSession(request, stored)) {
    return pathname === '/login' ? new Response(null, { status: 303, headers: { location: '/' } }) : undefined; // undefined = serve the file
  }
  return page('', 401);
}
