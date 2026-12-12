import { NextRequest, NextResponse } from 'next/server';
import { fail, overDailyLimit, sessionUser } from '@/lib/api';

export async function POST(request: NextRequest) {
  const email = (await sessionUser())?.email;
  if (!email) return fail(401, 'unauthorized', 'Sign in to use voice.');
  const limited = await overDailyLimit(email, 'speech');
  if (limited) return limited;
  try {
    const t0 = Date.now();
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File;
    
    if (!audioFile) {
      return fail(400, 'bad_request', 'No audio was sent.');
    }

    console.log('Received audio file:', {
      name: audioFile.name,
      size: audioFile.size,
      type: audioFile.type
    });

  // Create FormData for Sarvam AI API
  const sarvamFormData = new FormData();
  // Some clients send Content-Type with codec parameters (e.g. 'audio/webm;codecs=opus')
  // Sarvam expects a canonical mime type. Normalize by stripping parameters.
  const normalizedType = audioFile.type ? audioFile.type.split(';')[0].trim() : 'application/octet-stream';
  console.log('Normalizing audio MIME type:', audioFile.type, '->', normalizedType);
  
  // Read the file as a buffer and create a new Blob with the normalized MIME type
  // This ensures the MIME type is properly set when sent via FormData
  const arrayBuffer = await audioFile.arrayBuffer();
  const blob = new Blob([arrayBuffer], { type: normalizedType });
  const normalizedFile = new File([blob], audioFile.name, { type: normalizedType });
  sarvamFormData.append('file', normalizedFile, audioFile.name);

    // Call Sarvam AI API directly using configured key
    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) throw new Error('SARVAM_API_KEY not configured');

    const tApiStart = Date.now();
    const sarvamResponse = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
      },
      body: sarvamFormData,
    });
    const tApiEnd = Date.now();

    if (!sarvamResponse.ok) {
      const errorText = await sarvamResponse.text();
      console.error('Sarvam AI API error:', sarvamResponse.status, errorText);
      throw new Error(`Sarvam AI API error: ${sarvamResponse.status} - ${errorText}`);
    }

    const result = await sarvamResponse.json();
    console.log('Sarvam AI result:', result);

    // Handle different response formats from Sarvam AI
    let extractedText = '';
    let detectedLanguage = 'en';

    if (typeof result === 'string') {
      extractedText = result;
    } else if (result.text) {
      extractedText = result.text;
    } else if (result.transcript) {
      extractedText = result.transcript;
    } else if (result.translation) {
      extractedText = result.translation;
    } else if (result.result) {
      extractedText = result.result;
    } else if (result.data && result.data.text) {
      extractedText = result.data.text;
    } else {
      console.log('Unexpected response format:', result);
      extractedText = 'No text detected';
    }

    if (result.language) {
      detectedLanguage = result.language;
    } else if (result.source_language) {
      detectedLanguage = result.source_language;
    } else if (result.detected_language) {
      detectedLanguage = result.detected_language;
    }

    const tEnd = Date.now();
    const timings = {
      totalMs: tEnd - t0,
      providerMs: tApiEnd - tApiStart
    };
    const serverTiming = [`total;dur=${timings.totalMs}`, `provider;dur=${timings.providerMs}`].join(', ');

    return NextResponse.json({ 
      success: true, 
      text: extractedText.trim(),
      language: detectedLanguage,
      timings
    }, { headers: { 'Server-Timing': serverTiming } });

  } catch (error) {
    console.error('Speech-to-text error:', error);
    
    return fail(502, 'speech_error', "Couldn't make out the recording. Please try again.");
  }
}
