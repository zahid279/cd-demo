/**
 * ProofCraft — Cryptography, Password Hashing, JWT Cookies & CSRF
 * Uses Node.js built-in `node:crypto` (scrypt, HS256 JWT, Ed25519).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEYS_DIR = path.resolve(__dirname, '..', '.keys');
fs.mkdirSync(KEYS_DIR, { recursive: true });

function loadOrCreateSecrets() {
  const keyFile = path.join(KEYS_DIR, 'keys.json');
  if (fs.existsSync(keyFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
      if (saved.jwtSecret && saved.edPrivatePem && saved.edPublicPem) return saved;
    } catch {
      // Regenerate if corrupt
    }
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const data = {
    keyId: 'pc-ed25519-2026-v1',
    jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
    edPrivatePem: process.env.ED25519_PRIVATE_KEY_PEM || privateKey.export({ type: 'pkcs8', format: 'pem' }),
    edPublicPem: publicKey.export({ type: 'spki', format: 'pem' }),
  };
  fs.writeFileSync(keyFile, JSON.stringify(data, null, 2), 'utf8');
  return data;
}

const SECRETS = loadOrCreateSecrets();

export const KEY_ID = SECRETS.keyId;
export const PUBLIC_KEY_PEM = SECRETS.edPublicPem;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, salt, hex] = stored.split('$');
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function signJwt(payload, ttlSeconds = 28800) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRETS.jwtSecret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRETS.jwtSecret).update(`${header}.${body}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sortKeysDeep(val) {
  if (Array.isArray(val)) return val.map(sortKeysDeep);
  if (val && typeof val === 'object') {
    const out = {};
    for (const k of Object.keys(val).sort()) out[k] = sortKeysDeep(val[k]);
    return out;
  }
  return val;
}

export function canonicalize(obj) {
  return JSON.stringify(sortKeysDeep(obj));
}

export function signCredentialPayload(canonicalText) {
  return crypto.sign(null, Buffer.from(canonicalText, 'utf8'), SECRETS.edPrivatePem).toString('base64');
}

export function verifyCredentialSignature(canonicalText, signatureB64) {
  try {
    return crypto.verify(
      null,
      Buffer.from(canonicalText, 'utf8'),
      SECRETS.edPublicPem,
      Buffer.from(signatureB64, 'base64')
    );
  } catch {
    return false;
  }
}

export function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function issueSessionCookies(res, user, csrfToken) {
  const access = signJwt({ uid: user.id, role: user.role, typ: 'access' }, 60 * 60 * 8);
  const refresh = signJwt({ uid: user.id, role: user.role, typ: 'refresh' }, 60 * 60 * 24 * 7);
  res.setHeader('Set-Cookie', [
    `sp_access=${encodeURIComponent(access)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800`,
    `sp_refresh=${encodeURIComponent(refresh)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
    `sp_csrf=${encodeURIComponent(csrfToken)}; Path=/; SameSite=Lax; Max-Age=604800`,
  ]);
}

export function clearSessionCookies(res) {
  res.setHeader('Set-Cookie', [
    'sp_access=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
    'sp_refresh=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
  ]);
}
