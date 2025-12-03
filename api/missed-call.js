import twilio from 'twilio';

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_FROM_NUMBER,
  TWILIO_MESSAGING_SERVICE_SID,
  OPENAI_API_KEY
} = process.env;

const client =
  TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
    ? twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    : null;

const { VoiceResponse } = twilio.twiml;

function parsePayload(req) {
  if (!req.body) {
    return {};
  }

  if (typeof req.body === 'string') {
    return Object.fromEntries(new URLSearchParams(req.body));
  }

  return req.body;
}

function describeLocation({ callerCity, callerState }) {
  if (callerCity && callerState) return `${callerCity}, ${callerState}`;
  return callerCity || callerState || 'the Coachella Valley';
}

function buildFallbackMessage({ callerName, callerCity, callerState }) {
  const location = describeLocation({ callerCity, callerState });

  return `Hi${callerName ? ` ${callerName}` : ''}, this is A-Team Drains. We missed your call but would love to help. Reply to this text or call us at (760) 766-1880 for fast service in ${location}.`;
}

function buildVoiceMessage(locationLabel) {
  return `Sorry we missed your call. We just sent you a text so you can reply or call us back at seven six zero seven six six one eight eight zero for fast plumbing help in ${locationLabel}.`;
}

async function buildAiMessage(context) {
  if (!OPENAI_API_KEY) {
    return buildFallbackMessage(context);
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.4,
        messages: [
          {
            role: 'system',
            content:
              'You craft concise, friendly SMS follow-ups for a local plumber called A-Team Drains.'
          },
          {
            role: 'user',
            content: `Create a reassuring SMS (max 320 characters) letting the caller know we missed them, referencing their city or region (${context.callerCity || context.callerState || 'Coachella Valley'}), and inviting them to reply or call (760) 766-1880. Sign off as "A-Team Drains".`
          }
        ]
      })
    });

    const data = await response.json();
    const aiMessage =
      data?.choices?.[0]?.message?.content?.trim() || null;

    return aiMessage || buildFallbackMessage(context);
  } catch (error) {
    console.error('AI drafting failed', error);
    return buildFallbackMessage(context);
  }
}

async function sendFollowupMessage(callerNumber, context) {
  if (!callerNumber) {
    return;
  }

  try {
    const smsBody = await buildAiMessage(context);

    await client.messages.create({
      to: callerNumber,
      ...(TWILIO_MESSAGING_SERVICE_SID
        ? { messagingServiceSid: TWILIO_MESSAGING_SERVICE_SID }
        : { from: TWILIO_FROM_NUMBER }),
      body: smsBody
    });
  } catch (error) {
    console.error('Missed call SMS failed', error);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method not allowed');
  }

  if (!client) {
    return res.status(500).send('Twilio client not configured.');
  }

  const payload = parsePayload(req);
  const dialStatus = payload.DialCallStatus || payload.dialCallStatus;

  if (dialStatus === 'completed') {
    res.setHeader('Content-Type', 'text/xml');
    return res.status(200).send('<Response/>');
  }

  const callerNumber = payload.From;

  if (!callerNumber) {
    res.setHeader('Content-Type', 'text/xml');
    return res.status(400).send('<Response/>');
  }

  const callerContext = {
    callerName: payload.CallerName || '',
    callerCity: payload.CallerCity || '',
    callerState: payload.CallerState || ''
  };

  const followUpPromise = sendFollowupMessage(callerNumber, callerContext);

  const voiceResponse = new VoiceResponse();
  voiceResponse.say(
    { voice: 'alice', language: 'en-US' },
    buildVoiceMessage(describeLocation(callerContext))
  );
  voiceResponse.pause({ length: 1 });
  voiceResponse.hangup();

  res.setHeader('Content-Type', 'text/xml');
  res.status(200).send(voiceResponse.toString());

  await followUpPromise;
  return;
}
