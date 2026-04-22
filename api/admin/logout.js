import { clearSessionCookie } from '../../lib/admin-auth.js';

export default function handler(req, res) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Set-Cookie', clearSessionCookie());
    res.setHeader('Location', '/api/admin');
    return res.status(302).end();
}
