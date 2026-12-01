const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const engineSrc = html.split('/* === ENGINE START === */')[1].split('/* === ENGINE END === */')[0];

const {
  calcRmsDb,
  calcPeakDb,
  detectClipping,
  classifyNoise,
  classifyBleed,
  classifyLatency,
  analyzeBrightness,
  detectHfpDrop,
  buildVerdict,
  formatReport
} = new Function(engineSrc + ';return {calcRmsDb,calcPeakDb,detectClipping,classifyNoise,classifyBleed,classifyLatency,analyzeBrightness,detectHfpDrop,buildVerdict,formatReport}')();

let fail = 0;
function ok(cond, msg) {
  if (!cond) {
    fail++;
    console.log('FALHOU:', msg);
  } else {
    console.log('ok  ', msg);
  }
}

// 1. RMS & Peak dB safety on empty/zero/full-scale buffers
ok(calcRmsDb([]) === -90, 'calcRmsDb vazio retorna -90 dBFS');
ok(calcRmsDb(new Float32Array(256)) === -90, 'calcRmsDb silêncio absoluto retorna -90 dBFS');
ok(calcRmsDb(new Float32Array(128).fill(1)) === 0, 'calcRmsDb sinal máximo retorna 0 dBFS');
ok(calcPeakDb(new Float32Array([0, -0.5, 0.25])) > -7 && calcPeakDb(new Float32Array([0, -0.5, 0.25])) < -5, 'calcPeakDb de 0.5 é ~ -6 dBFS');
ok(calcPeakDb([]) === -90, 'calcPeakDb vazio retorna -90 dBFS');

// 2. Clipping detection
ok(detectClipping(new Float32Array([0.1, -0.2, 0.5])).clipped === false, 'sinal normal não marca clipping');
ok(detectClipping(new Float32Array([0.99, -0.98, 0.97, 0.1])).clipped === true, '3 amostras acima do limiar marcam clipping');
ok(detectClipping([]).clipped === false, 'buffer vazio não marca clipping');

// 3. Noise classification
ok(classifyNoise(null).nivel === 'pendente', 'ruído null fica pendente');
ok(classifyNoise(-55).nivel === 'silencioso', '-55 dBFS é silencioso');
ok(classifyNoise(-40).nivel === 'ambiente', '-40 dBFS é ruído moderado');
ok(classifyNoise(-20).nivel === 'barulhento', '-20 dBFS é barulhento');

// 4. Bleed / Crosstalk classification
ok(classifyBleed(null, null).nivel === 'pendente', 'vazamento null fica pendente');
ok(classifyBleed(-55, -53).nivel === 'ok', 'diferença de +2 dB não marca vazamento');
ok(classifyBleed(-55, -46).nivel === 'leve', 'diferença de +9 dB marca vazamento leve');
ok(classifyBleed(-55, -35).nivel === 'forte', 'diferença de +20 dB marca vazamento forte');

const bleedState = { micTested: true, noiseDb: -54, bleedBaseDb: -55, bleedDuringDb: -34 };
const vBleed = buildVerdict(bleedState);
ok(vBleed.uses.find((u) => u.id === 'call').status === 'atencao', 'vazamento forte marca Call como atenção');
ok(vBleed.uses.find((u) => u.id === 'live').status === 'atencao', 'vazamento forte marca Live como atenção');

// 5. Latency classification
ok(classifyLatency(null).nivel === 'pendente', 'latência null fica pendente');
ok(classifyLatency(40).nivel === 'excelente', '40 ms é excelente');
ok(classifyLatency(120).nivel === 'bom', '120 ms é bom');
ok(classifyLatency(210).nivel === 'medio', '210 ms é médio');
ok(classifyLatency(320).nivel === 'alto', '320 ms é alto');

// 5. Brightness / Backlight analysis
ok(analyzeBrightness(null, null).nivel === 'pendente', 'brilho null fica pendente');
ok(analyzeBrightness(30, 80).nivel === 'escuro', 'rosto escuro detectado');
ok(analyzeBrightness(90, 200).nivel === 'contraluz', 'contraluz forte detectado');
ok(analyzeBrightness(135, 110).nivel === 'ok', 'iluminação boa detectada');

// 6. Bluetooth HFP Drop detection
ok(detectHfpDrop({ sampleRate: 8000, channelCount: 1, label: 'Headset BT', userReportedMuffled: null }).degraded === true, '8 kHz detecta queda HFP');
ok(detectHfpDrop({ sampleRate: 48000, channelCount: 1, label: 'JBL Tune Hands-Free AG Audio', userReportedMuffled: null }).degraded === true, 'label Hands-Free mono detecta HFP');
ok(detectHfpDrop({ sampleRate: 48000, channelCount: 2, label: 'USB Mic', userReportedMuffled: true }).degraded === true, 'usuário marcando abafado detecta HFP');
ok(detectHfpDrop({ sampleRate: 48000, channelCount: 2, label: 'USB Mic', userReportedMuffled: false }).degraded === false, '48 kHz limpo não acusa HFP');

// 7. Verdict & Report
const goodState = {
  stereo: 'ok',
  hfp: { sampleRate: 48000, channelCount: 2, label: 'Mic Mesa', userReportedMuffled: false },
  latencyMs: 40,
  noiseDb: -54,
  micTested: true,
  clippingDetected: false,
  camRes: '1280x720 @ 30 fps',
  camCenterLuma: 140,
  camBgLuma: 120
};
const vGood = buildVerdict(goodState);
ok(vGood.uses.every((u) => u.status === 'otimo'), 'cenário perfeito retorna ótimo em todos os usos');
ok(vGood.tips.length === 0, 'cenário perfeito sem dicas de erro');

const badState = {
  stereo: 'invertido',
  hfp: { sampleRate: 8000, channelCount: 1, label: 'Fone BT Hands-Free', userReportedMuffled: true },
  latencyMs: 310,
  noiseDb: -22,
  micTested: true,
  clippingDetected: true,
  camRes: '640x480',
  camCenterLuma: 40,
  camBgLuma: 210
};
const vBad = buildVerdict(badState);
ok(vBad.uses.every((u) => u.status === 'atencao'), 'cenário ruim acusa atenção em todos os usos');
ok(vBad.tips.length >= 5, 'cenário ruim gera múltiplas dicas práticas');

const rep = formatReport(badState, vBad);
ok(rep.includes('Pico Som') && rep.includes('Hands-Free') && rep.includes('310 ms') && rep.includes('Vazamento fone→mic'), 'relatório formatado traz resumo completo');

console.log(fail ? `${fail} FALHAS` : 'TUDO OK');
process.exit(fail ? 1 : 0);
