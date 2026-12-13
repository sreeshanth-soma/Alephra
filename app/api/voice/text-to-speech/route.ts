import { NextRequest, NextResponse } from 'next/server';
import { fail, overDailyLimit, sessionUser } from '@/lib/api';

const V3_SPEAKERS = new Set(['priya', 'ritu', 'neha', 'kavya', 'shubh', 'aditya', 'rahul']);
const DEFAULT_SPEAKER = 'priya';

export async function POST(request: NextRequest) {
  const email = (await sessionUser())?.email;
  if (!email) return fail(401, 'unauthorized', 'Sign in to use voice.');
  const limited = await overDailyLimit(email, 'speech');
  if (limited) return limited;
  try {
    const t0 = Date.now();
    const { text, target_language_code, speaker } = await request.json();
    
    if (!text || text.trim() === '') {
      console.log('Empty text provided, returning error');
      return NextResponse.json({ error: 'No text provided' }, { status: 400 });
    }

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      console.error('SARVAM_API_KEY is not set');
      return NextResponse.json({ 
        success: false,
        useBrowserTTS: true,
        message: 'Sarvam API key not configured',
        error: 'API key missing'
      });
    }
    
    // Determine target language code
    let targetLanguageCode = target_language_code;
    if (!targetLanguageCode) {
      // Detect language using Sarvam's detect-language endpoint
      try {
        const detectResp = await fetch("https://api.sarvam.ai/detect-language", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": apiKey,
          },
          body: JSON.stringify({ text }),
        });
        
        if (detectResp.ok) {
          const detectJson = await detectResp.json();
          targetLanguageCode = detectJson.language_code || detectJson.language || "en-IN";
        } else {
          targetLanguageCode = "en-IN"; // fallback
        }
      } catch (error) {
        console.error('Language detection error:', error);
        targetLanguageCode = "en-IN"; // fallback
      }
    }

    console.log('Using target language:', targetLanguageCode);
    console.log('Text to convert:', text.substring(0, 100) + '...');
    console.log('Full text length:', text.length);
    console.log('Text is empty?', text.trim() === '');

    // The bulbul:v3 voices the voice page offers. v3 rejects the retired v2 voices (anushka, ...), which a page loaded
    // before this change may still send, so anything else gets the default.
    const selectedSpeaker = V3_SPEAKERS.has(speaker) ? speaker : DEFAULT_SPEAKER;

    // Map language codes to Sarvam AI supported format
    const sarvamLanguageMap: { [key: string]: string } = {
      'te-IN': 'te-IN', // Telugu
      'hi-IN': 'hi-IN', // Hindi
      'ta-IN': 'ta-IN', // Tamil
      'bn-IN': 'bn-IN', // Bengali
      'gu-IN': 'gu-IN', // Gujarati
      'kn-IN': 'kn-IN', // Kannada
      'ml-IN': 'ml-IN', // Malayalam
      'mr-IN': 'mr-IN', // Marathi
      'pa-IN': 'pa-IN', // Punjabi
      'en-IN': 'en-IN', // English
    };

    // Ensure we use the correct Sarvam language code
    const sarvamLanguageCode = sarvamLanguageMap[targetLanguageCode] || targetLanguageCode;
    console.log('Mapped to Sarvam language code:', sarvamLanguageCode);
    

    // Call Sarvam TTS with optimized payload for faster processing
    const requestBody = {
      text: text,
      target_language_code: sarvamLanguageCode,
      speaker: selectedSpeaker,
      speech_sample_rate: 22050, // High quality
      model: "bulbul:v3", // bulbul:v2 was retired by Sarvam (400 "deprecated")
      pace: 1.0, // Normal speaking pace
      loudness: 1.0 // Normal volume
    };
    
    console.log('Sending request to Sarvam TTS:', {
      url: "https://api.sarvam.ai/text-to-speech",
      body: requestBody,
    });
    
    const tApiStart = Date.now();
    const ttsResp = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(requestBody),
    });
    const tApiEnd = Date.now();

    if (!ttsResp.ok) {
      const err = await ttsResp.text();
      console.error('Sarvam TTS API error:', ttsResp.status, err);
      console.error('Request details:', {
        text: text.substring(0, 50) + '...',
        target_language_code: sarvamLanguageCode,
        speaker: selectedSpeaker,
        model: requestBody.model,
        fullRequestBody: requestBody
      });
      
      // Handle specific error cases
      if (ttsResp.status === 403) {
        console.error('Sarvam API subscription issue - falling back to browser TTS');
        return NextResponse.json({ 
          success: false,
          useBrowserTTS: true,
          message: 'Sarvam API subscription expired or invalid - using browser TTS',
          error: 'Subscription issue'
        });
      }
      
      if (ttsResp.status === 400) {
        console.error('Sarvam API bad request - check parameters');
        return NextResponse.json({ 
          success: false,
          useBrowserTTS: true,
          message: 'Sarvam API bad request - using browser TTS',
          error: 'Bad request',
          details: err
        });
      }
      
      throw new Error(`TTS failed: ${ttsResp.status} - ${err}`);
    }

    const ttsJson = await ttsResp.json();
    console.log('Sarvam TTS response:', { 
      hasAudios: !!ttsJson.audios, 
      audiosLength: ttsJson.audios?.length || 0,
      requestId: ttsJson.request_id,
      language: targetLanguageCode 
    });

    // Sarvam returns audios array, take the first one
    const audioBase64 = ttsJson.audios && ttsJson.audios.length > 0 ? ttsJson.audios[0] : null;
    
    if (audioBase64) {
      const tEnd = Date.now();
      const timings = {
        totalMs: tEnd - t0,
        providerMs: tApiEnd - tApiStart
      };
      const serverTiming = [`total;dur=${timings.totalMs}`, `provider;dur=${timings.providerMs}`].join(', ');
      return NextResponse.json({ 
        success: true,
        audio_base64: audioBase64,
        language: targetLanguageCode,
        message: 'Audio generated successfully',
        timings
      }, { headers: { 'Server-Timing': serverTiming } });
    } else {
      throw new Error('No audio data received from Sarvam AI');
    }

  } catch (error) {
    console.error('Text-to-speech error:', error);
    return NextResponse.json({ 
      success: false,
      useBrowserTTS: true,
      message: 'Using browser text-to-speech as fallback',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
