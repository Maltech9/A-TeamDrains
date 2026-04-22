import twilio from 'twilio';
import { isAuthenticated } from '../../lib/admin-auth.js';

const {
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
    TWILIO_MESSAGING_SERVICE_SID,
    NOTIFY_NUMBER,
    FORWARD_TO_NUMBER
} = process.env;

const client =
    TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
        ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        : null;

function secureHeaders(res) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
}

function parseWebsiteLead(msg) {
    if (!msg.body || !msg.body.startsWith('New website lead:')) return null;
    const data = { sid: msg.sid, date: msg.dateSent, status: msg.status };
    for (const line of msg.body.split('\n')) {
        const idx = line.indexOf(':');
        if (idx === -1) continue;
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key === 'Name') data.name = val;
        else if (key === 'Phone') data.phone = val;
        else if (key === 'Message') data.message = val;
    }
    return data;
}

export default async function handler(req, res) {
    secureHeaders(res);

    if (!isAuthenticated(req)) {
        return res.status(401).json({ error: 'unauthorized' });
    }
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        return res.status(405).json({ error: 'method not allowed' });
    }
    if (!client) {
        return res.status(500).json({ error: 'Twilio credentials are not configured.' });
    }

    const rawDays = Array.isArray(req.query?.days) ? req.query.days[0] : req.query?.days;
    const days = Math.min(Math.max(parseInt(rawDays || '30', 10) || 30, 1), 180);
    const since = new Date(Date.now() - days * 86400000);

    try {
        const [messages, calls] = await Promise.all([
            client.messages.list({ dateSentAfter: since, limit: 500 }),
            client.calls.list({ startTimeAfter: since, limit: 500 })
        ]);

        const safeMessages = messages.map((m) => ({
            sid: m.sid,
            from: m.from,
            to: m.to,
            body: m.body,
            direction: m.direction,
            status: m.status,
            errorCode: m.errorCode ?? null,
            errorMessage: m.errorMessage ?? null,
            numSegments: m.numSegments ?? null,
            price: m.price ?? null,
            dateSent: m.dateSent,
            dateCreated: m.dateCreated
        }));

        const safeCalls = calls.map((c) => ({
            sid: c.sid,
            from: c.from,
            to: c.to,
            direction: c.direction,
            status: c.status,
            duration: c.duration,
            startTime: c.startTime,
            endTime: c.endTime,
            parentCallSid: c.parentCallSid ?? null,
            forwardedFrom: c.forwardedFrom ?? null,
            price: c.price ?? null
        }));

        const websiteLeads = safeMessages
            .map(parseWebsiteLead)
            .filter(Boolean)
            .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        return res.status(200).json({
            generatedAt: new Date().toISOString(),
            days,
            websiteLeads,
            messages: safeMessages,
            calls: safeCalls,
            meta: {
                notifyNumber: NOTIFY_NUMBER || null,
                fromNumber: TWILIO_FROM_NUMBER || null,
                hasMessagingService: Boolean(TWILIO_MESSAGING_SERVICE_SID),
                forwardToNumber: FORWARD_TO_NUMBER ? '***' + FORWARD_TO_NUMBER.slice(-4) : null
            }
        });
    } catch (error) {
        console.error('admin/leads failed', error);
        return res.status(500).json({ error: error.message || 'Twilio query failed' });
    }
}
