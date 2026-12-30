const generateTrackingIdTest = require('./unit/generateTrackingId.test');
const locationServiceTest = require('./unit/locationService.test');
const reportValidationTest = require('./unit/reportValidation.test');
const translationsTest = require('./unit/translations.test');
const dispatchDossierTest = require('./unit/dispatchDossier.test');
const emailTemplateTest = require('./unit/emailTemplate.test');
const departmentAndSeverityTest = require('./unit/departmentAndSeverity.test');
const departmentDbRouterTest = require('./unit/departmentDbRouter.test');
const roadSnapAndTierTest = require('./unit/roadSnapAndTier.test');
const imageOptimizationTest = require('./unit/imageOptimization.test');
const aiFallbackAndXaiTest = require('./unit/aiFallbackAndXai.test');
const aiBenchmarkTest = require('./eval/aiBenchmark.test');

const healthTest = require('./integration/health.test');
const authTest = require('./integration/auth.test');
const reportsApiTest = require('./integration/reportsApi.test');
const publicAndAnonymousTest = require('./integration/publicAndAnonymousReports.test');
const escalationLifecycleTest = require('./integration/escalationLifecycle.test');
const departmentsApiTest = require('./integration/departmentsApi.test');

async function runAll() {
  console.log('\n======================================================');
  console.log('🧪 JANSHAYAK AI - PRODUCTION AUTOMATED TEST SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  const suites = [
    { name: 'Unit: generateTrackingId (Entropy & Format)', runner: generateTrackingIdTest.run },
    { name: 'Unit: locationService (Reverse Geocoding & Fallback)', runner: locationServiceTest.run },
    { name: 'Unit: reportValidation (Joi Schemas & Escalation Rules)', runner: reportValidationTest.run },
    { name: 'Unit: translations (Trilingual Parity EN / HI / BN)', runner: translationsTest.run },
    { name: 'Unit: dispatchDossier (Mailto CC & Officer Docket)', runner: dispatchDossierTest.run },
    { name: 'Unit: emailTemplate (Stage 1 Complaint Draft Generation)', runner: emailTemplateTest.run },
    { name: 'Unit: departmentAndSeverity (Gap 4 Dept, Gap 5 Rule Severity & Gap 6 Helpers)', runner: departmentAndSeverityTest.run },
    { name: 'Unit: departmentDbRouter (Priority Escalation & DB Email Template CC)', runner: departmentDbRouterTest.run },
    { name: 'Unit: roadSnapAndTier (Chauraha Overpass Snapping & NH/SH/Gully Routing)', runner: roadSnapAndTierTest.run },
    { name: 'Unit: imageOptimization (Sharp WebP Compression & EXIF Stripping)', runner: imageOptimizationTest.run },
    { name: 'Unit: aiFallbackAndXai (Gap 2, 3, 8 Multimodal & XAI Fallback)', runner: aiFallbackAndXaiTest.run },
    { name: 'Eval: Real-World Multilingual Benchmark (Gap 10 EN/HI/BN/Hinglish/Banglish)', runner: aiBenchmarkTest.run },
    { name: 'Integration: Health Check Endpoint', runner: healthTest.run },
    { name: 'Integration: Admin & Citizen Authentication API', runner: authTest.run },
    { name: 'Integration: Reports End-to-End API Flow', runner: reportsApiTest.run },
    { name: 'Integration: Verified Public vs Anonymous Modes', runner: publicAndAnonymousTest.run },
    { name: 'Integration: 5-Stage Escalation Lifecycle & Stats', runner: escalationLifecycleTest.run },
    { name: 'Integration: Department Email DB, Lookup & Admin RBAC', runner: departmentsApiTest.run }
  ];

  for (const suite of suites) {
    console.log(`▶ Running ${suite.name}...`);
    try {
      await suite.runner();
      passed++;
    } catch (err) {
      console.error(`  ✖ FAIL in ${suite.name}:`, err.message);
      if (err.stack) console.error(err.stack);
      failed++;
    }
  }

  console.log('\n======================================================');
  console.log(`🏁 TEST SUMMARY: ${passed} Passed, ${failed} Failed out of ${suites.length} Suites`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAll();
