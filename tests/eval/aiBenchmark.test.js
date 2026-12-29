const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { analyzeWithAI, getAiServiceHealth } = require('../../server/src/services/aiClient.service');

async function runBenchmark() {
  const datasetPath = path.join(__dirname, 'realWorldDataset.json');
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  const health = await getAiServiceHealth();

  let catCorrect = 0;
  let sevCorrect = 0;
  let deptCorrect = 0;
  let totalLatency = 0;

  for (const sample of dataset) {
    const t0 = Date.now();
    const res = await analyzeWithAI({
      text: sample.text
    });
    totalLatency += Date.now() - t0;

    if (res.predictedCategory === sample.expectedCategory) catCorrect++;
    if (res.severity?.level === sample.expectedSeverity) sevCorrect++;
    if (res.department?.id === sample.expectedDepartment) deptCorrect++;
  }

  const total = dataset.length;
  const catAcc = ((catCorrect / total) * 100).toFixed(1);
  const sevAcc = ((sevCorrect / total) * 100).toFixed(1);
  const deptAcc = ((deptCorrect / total) * 100).toFixed(1);
  const avgLatency = Math.round(totalLatency / total);

  console.log(
    `  📊 Real-World Dataset (${total} EN/HI/BN/Hinglish/Banglish samples | Mode: ${
      health.online ? 'Pretrained Python ML' : 'Rule Fallback'
    }):`
  );
  console.log(
    `     Category Acc: ${catAcc}% (${catCorrect}/${total}) | Severity Acc: ${sevAcc}% (${sevCorrect}/${total}) | Dept Acc: ${deptAcc}% (${deptCorrect}/${total}) | Avg Latency: ${avgLatency}ms`
  );

  assert(catCorrect / total >= 0.65, `Expected >=65% category accuracy on real-world dataset, got ${catAcc}%`);
  assert(sevCorrect / total >= 0.65, `Expected >=65% severity accuracy on real-world dataset, got ${sevAcc}%`);
}

async function run() {
  await runBenchmark();
  console.log('  ✔ Gap 10 Real-World Multilingual Evaluation Benchmark passed');
}

module.exports = { run };
