import twilio from 'twilio';

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_FROM_NUMBER,
  TWILIO_MESSAGING_SERVICE_SID,
  NOTIFY_NUMBER
} = process.env;

const requiredEnv = [
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'NOTIFY_NUMBER'
];

const client =
  TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
    ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    : null;

function parseBody(req) {
  if (!req.body) {
    return {};
  }

  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }

  return req.body;
}

function validateFields({ name, phone, message }) {
  return Boolean(
    name?.trim().length &&
      phone?.trim().length &&
      message?.trim().length
  );
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!client) {
    return res
      .status(500)
      .json({ error: 'Twilio credentials are not configured.' });
  }

  const missing = requiredEnv.filter(
    (key) => !process.env[key]
  );

  if (!TWILIO_FROM_NUMBER && !TWILIO_MESSAGING_SERVICE_SID) {
    missing.push('TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID');
  }

  if (missing.length) {
    return res.status(500).json({
      error: `Missing required environment variables: ${missing.join(', ')}`
    });
  }

  const payload = parseBody(req);

  if (!validateFields(payload)) {
    return res
      .status(400)
      .json({ error: 'Please provide your name, phone, and message.' });
  }

  const { name, phone, message } = payload;

  const body = [
    'New website lead:',
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Message: ${message}`
  ].join('\n');

  try {
    await client.messages.create({
      to: NOTIFY_NUMBER,
      ...(TWILIO_MESSAGING_SERVICE_SID
        ? { messagingServiceSid: TWILIO_MESSAGING_SERVICE_SID }
        : { from: TWILIO_FROM_NUMBER }),
      body
    });

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Twilio SMS failed', error);
    return res.status(500).json({
      error: 'We could not send your message. Please call us directly.'
    });
  }
}
