const assert = require('assert');
const http = require('http');

function testHealthEndpoint() {
  return new Promise((resolve, reject) => {
    http.get('http://localhost:5000/api/v1/health', (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try {
          assert.strictEqual(res.statusCode, 200, 'Health endpoint should return 200');
          const body = JSON.parse(data);
          assert.strictEqual(body.success, true, 'Response success must be true');
          assert(body.message.includes('healthy'), 'Message should indicate health');
          console.log('  ✔ Health endpoint integration test passed');
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', (err) => reject(new Error(`Failed to connect to backend for health check: ${err.message}`)));
  });
}

async function run() {
  await testHealthEndpoint();
}

module.exports = { run };
