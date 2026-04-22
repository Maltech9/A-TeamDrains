import crypto from 'node:crypto';

const COOKIE_NAME = 'atd_admin';
const MAX_AGE_SECONDS = 8 * 60 * 60;

function getSecret() {
    const s = process.env.ADMIN_SESSION_SECRET;
    return typeof s === 'string' && s.length >= 16 ? s : '';
}

function b64url(buf) {
    return Buffer.from(buf)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

function b64urlDecode(s) {
    let x = s.replace(/-/g, '+').replace(/_/g, '/');
    while (x.length % 4) x += '=';
    return Buffer.from(x, 'base64');
}

export function createSessionCookie() {
    const secret = getSecret();
    if (!secret) throw new Error('ADMIN_SESSION_SECRET is not set or too short (need >= 16 chars).');
    const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
    const payloadB64 = b64url(JSON.stringify({ exp }));
    const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest();
    const token = `${payloadB64}.${b64url(sig)}`;
    return `${COOKIE_NAME}=${token}; Max-Age=${MAX_AGE_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function clearSessionCookie() {
    return `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function isAuthenticated(req) {
    const secret = getSecret();
    if (!secret) return false;
    const cookieHeader = req.headers?.cookie || '';
    const entry = cookieHeader
        .split(/;\s*/)
        .find((c) => c.startsWith(`${COOKIE_NAME}=`));
    if (!entry) return false;
    const token = entry.slice(COOKIE_NAME.length + 1);
    const [payloadB64, sigB64] = token.split('.');
    if (!payloadB64 || !sigB64) return false;

    let providedSig;
    try {
        providedSig = b64urlDecode(sigB64);
    } catch {
        return false;
    }
    const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest();
    if (providedSig.length !== expectedSig.length) return false;
    if (!crypto.timingSafeEqual(providedSig, expectedSig)) return false;

    try {
        const { exp } = JSON.parse(b64urlDecode(payloadB64).toString('utf8'));
        if (typeof exp !== 'number') return false;
        if (Math.floor(Date.now() / 1000) > exp) return false;
        return true;
    } catch {
        return false;
    }
}

export function verifyPassword(input) {
    const stored = process.env.ADMIN_PASSWORD;
    if (typeof stored !== 'string' || stored.length < 8) return false;
    if (typeof input !== 'string') return false;
    const a = Buffer.from(stored, 'utf8');
    const b = Buffer.from(input, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}
