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

// Track processed calls to prevent duplicate SMS (in-memory, resets on cold start)
const processedCalls = new Map();
const DEDUP_WINDOW_MS = 60000; // 60 seconds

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

  return `Hi${callerName ? ` ${callerName}` : ''}, this is A-Team Drains. We missed your call but would love to help. Reply to this text or call us at 760 766 1880 for fast service in ${location}.`;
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
            content: `Create a reassuring SMS (max 320 characters) letting the caller know we missed them, referencing their city or region (${context.callerCity || context.callerState || 'Coachella Valley'}), and inviting them to reply or call 760 766 1880. Sign off as "A-Team Drains".`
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
    console.warn('sendFollowupMessage: No caller number provided');
    return;
  }

  if (!client) {
    console.error('sendFollowupMessage: Twilio client not initialized');
    return;
  }

  if (!TWILIO_FROM_NUMBER && !TWILIO_MESSAGING_SERVICE_SID) {
    console.error('sendFollowupMessage: Missing TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID - SMS cannot be sent');
    return;
  }

  try {
    const smsBody = await buildAiMessage(context);
    if (!smsBody) {
      console.error('sendFollowupMessage: Failed to generate SMS body');
      return;
    }

    const messageParams = {
      to: callerNumber,
      body: smsBody
    };

    if (TWILIO_MESSAGING_SERVICE_SID) {
      messageParams.messagingServiceSid = TWILIO_MESSAGING_SERVICE_SID;
    } else if (TWILIO_FROM_NUMBER) {
      messageParams.from = TWILIO_FROM_NUMBER;
    }

    const result = await client.messages.create(messageParams);
    console.log('Missed call SMS sent successfully:', {
      sid: result.sid,
      to: callerNumber,
      status: result.status
    });
  } catch (error) {
    console.error('Missed call SMS failed:', {
      error: error.message,
      code: error.code,
      status: error.status,
      callerNumber,
      hasFromNumber: !!TWILIO_FROM_NUMBER,
      hasMessagingService: !!TWILIO_MESSAGING_SERVICE_SID
    });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method not allowed');
  }

  if (!client) {
    console.error('missed-call handler: Twilio client not configured');
    return res.status(500).send('Twilio client not configured.');
  }

  const payload = parsePayload(req);
  const dialStatus = payload.DialCallStatus || payload.dialCallStatus;
  // Use Caller (original caller) first, fallback to From
  const callerNumber = payload.Caller || payload.From;

  console.log('missed-call handler:', {
    dialStatus,
    callerNumber,
    caller: payload.Caller,
    from: payload.From,
    hasFromNumber: !!TWILIO_FROM_NUMBER,
    hasMessagingService: !!TWILIO_MESSAGING_SERVICE_SID
  });

  // Only skip SMS if call was actually answered and connected
  // 'completed' means answered and finished, 'connected' means answered
  // 'no-answer', 'busy', 'failed', 'canceled' are missed calls
  if (dialStatus === 'completed' || dialStatus === 'connected' || dialStatus === 'answered') {
    console.log('missed-call handler: Call was answered, skipping SMS');
    res.setHeader('Content-Type', 'text/xml');
    return res.status(200).send('<Response/>');
  }

  if (!callerNumber) {
    console.warn('missed-call handler: No caller number in payload', payload);
    res.setHeader('Content-Type', 'text/xml');
    return res.status(400).send('<Response/>');
  }

  // Deduplicate using CallSid to prevent double SMS
  const callSid = payload.CallSid || payload.callSid;
  if (callSid) {
    const now = Date.now();
    if (processedCalls.has(callSid)) {
      console.log('missed-call handler: Duplicate webhook for CallSid, skipping SMS', callSid);
      res.setHeader('Content-Type', 'text/xml');
      return res.status(200).send('<Response/>');
    }
    processedCalls.set(callSid, now);
    
    // Clean up old entries to prevent memory leak
    for (const [sid, timestamp] of processedCalls) {
      if (now - timestamp > DEDUP_WINDOW_MS) {
        processedCalls.delete(sid);
      }
    }
  }

  // Extract caller information - these should be available from the original call
  const callerContext = {
    callerName: payload.CallerName || payload.callerName || '',
    callerCity: payload.CallerCity || payload.callerCity || '',
    callerState: payload.CallerState || payload.callerState || ''
  };

  // IMPORTANT: Send SMS BEFORE responding to Twilio
  // On serverless (Vercel), function terminates after res.send()
  // The Twilio API call is fast - it just queues the message
  await sendFollowupMessage(callerNumber, callerContext);

  const voiceResponse = new VoiceResponse();
  voiceResponse.say(
    { voice: 'alice', language: 'en-US' },
    buildVoiceMessage(describeLocation(callerContext))
  );
  voiceResponse.pause({ length: 1 });
  voiceResponse.hangup();

  res.setHeader('Content-Type', 'text/xml');
  return res.status(200).send(voiceResponse.toString());
}

