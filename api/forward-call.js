import twilio from 'twilio';

const { FORWARD_TO_NUMBER, PUBLIC_BASE_URL, CALL_TIMEOUT = 5 } = process.env;

export default function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).send('Method not allowed');
  }

  if (!FORWARD_TO_NUMBER || !PUBLIC_BASE_URL) {
    return res
      .status(500)
      .send('Phone forwarding is not configured properly.');
  }

  const { VoiceResponse } = twilio.twiml;
  const twiml = new VoiceResponse();

  twiml.dial(
    {
      timeout: Number(CALL_TIMEOUT) || 20,
      action: `${PUBLIC_BASE_URL.replace(/\/$/, '')}/api/missed-call`
    },
    FORWARD_TO_NUMBER
  );

  res.setHeader('Content-Type', 'text/xml');
  return res.status(200).send(twiml.toString());
}
