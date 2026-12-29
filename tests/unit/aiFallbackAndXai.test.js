const assert = require('assert');
const { buildFallbackAnalysis, analyzeWithAI } = require('../../server/src/services/aiClient.service');

async function testMultilingualFallbackAndXai() {
  // Hinglish electrical emergency
  const hinglishRes = buildFallbackAnalysis({
    text: 'Khamba par bijli ka tar latak raha hai current ka khatra near school',
    hasImage: false
  });
  assert.strictEqual(hinglishRes.predictedCategory, 'electric_hazard');
  assert.strictEqual(hinglishRes.severity.level, 'High');
  assert.strictEqual(hinglishRes.department.id, 'electric_emergency');
  assert.strictEqual(hinglishRes.detectedLanguage, 'hinglish_or_banglish');
  assert(Array.isArray(hinglishRes.reasons) && hinglishRes.reasons.length >= 2);

  // Voice + Text multimodal tracking
  const voiceRes = buildFallbackAnalysis({
    text: '',
    voiceTranscript: 'Main road pe bada gadda hai accident risk',
    hasImage: true
  });
  assert.strictEqual(voiceRes.predictedCategory, 'pothole');
  assert(voiceRes.modalitiesUsed.includes('voice'));
  assert(voiceRes.modalitiesUsed.includes('image'));

  // analyzeWithAI returns a valid shape even if AI microservice is offline or online
  const liveOrFallback = await analyzeWithAI({
    text: 'Garbage dump overflowing near market',
    addressInfo: { city: 'Kolkata', formattedAddress: 'Park Street, Kolkata' }
  });
  assert(liveOrFallback.predictedCategory, 'Must return predictedCategory');
  assert(liveOrFallback.severity && liveOrFallback.severity.level, 'Must return severity.level');
  assert(liveOrFallback.department && liveOrFallback.department.id, 'Must return department.id');
}

async function run() {
  await testMultilingualFallbackAndXai();
  console.log('  ✔ Multilingual AI Client, Voice Modality & XAI Fallback tests passed');
}

module.exports = { run };
