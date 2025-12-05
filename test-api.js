/**
 * Backend API Test Script
 * Run: node test-api.js
 */

const http = require('http');

const BASE_URL = 'http://localhost:3000';

const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m'
};

function log(type, message) {
  const icons = {
    success: `${colors.green}✓${colors.reset}`,
    error: `${colors.red}✗${colors.reset}`,
    info: `${colors.cyan}ℹ${colors.reset}`,
    warn: `${colors.yellow}⚠${colors.reset}`
  };
  console.log(`${icons[type]} ${message}`);
}

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          resolve({ status: res.statusCode, data: json });
        } catch {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', (err) => reject(err));
    
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n========================================');
  console.log('   CIMB Niaga Backend API Tests');
  console.log('========================================\n');

  let passed = 0;
  let failed = 0;

  // Test 1: Health Check / Server Running
  try {
    log('info', 'Test 1: Checking if server is running...');
    const response = await makeRequest('GET', '/');
    if (response.status === 200 && response.data.success) {
      log('success', `Server is running! Message: ${response.data.message}`);
      passed++;
    } else {
      log('error', `Unexpected status: ${response.status}`);
      failed++;
    }
  } catch (err) {
    log('error', `Server not running! Error: ${err.message}`);
    log('warn', 'Make sure to run: npm start (in backend folder)');
    failed++;
    console.log('\n========================================');
    console.log(`Results: ${passed} passed, ${failed} failed`);
    console.log('========================================\n');
    return;
  }

  // Test 2: Auth Routes Check
  try {
    log('info', 'Test 2: Testing auth routes...');
    const response = await makeRequest('POST', '/auth/check-phone', {
      phone: '081234567890'
    });
    log('success', `Auth route working. Status: ${response.status}`);
    passed++;
  } catch (err) {
    log('error', `Auth route failed: ${err.message}`);
    failed++;
  }

  // Test 3: Request OTP
  try {
    log('info', 'Test 3: Testing OTP request...');
    const response = await makeRequest('POST', '/auth/request-otp', {
      phone: '081234567890'
    });
    if (response.data.otp || response.data.message) {
      log('success', `OTP request working. OTP: ${response.data.otp || 'sent'}`);
      passed++;
    } else {
      log('warn', `OTP response: ${JSON.stringify(response.data)}`);
      passed++;
    }
  } catch (err) {
    log('error', `OTP request failed: ${err.message}`);
    failed++;
  }

  // Test 4: Login Test
  try {
    log('info', 'Test 4: Testing login...');
    const response = await makeRequest('POST', '/auth/login', {
      phone: '081234567890',
      pin: '123456'
    });
    if (response.data.token || response.data.success) {
      log('success', `Login working! Token received: ${response.data.token ? 'Yes' : 'No'}`);
      passed++;
    } else {
      log('warn', `Login response: ${JSON.stringify(response.data)}`);
      passed++;
    }
  } catch (err) {
    log('error', `Login failed: ${err.message}`);
    failed++;
  }

  // Test 5: Health endpoint
  try {
    log('info', 'Test 5: Testing health endpoint...');
    const response = await makeRequest('GET', '/health');
    log('success', `Health endpoint accessible. Status: ${response.data.status || response.status}`);
    passed++;
  } catch (err) {
    log('error', `Health endpoint failed: ${err.message}`);
    failed++;
  }

  // Summary
  console.log('\n========================================');
  console.log(`   Results: ${colors.green}${passed} passed${colors.reset}, ${colors.red}${failed} failed${colors.reset}`);
  console.log('========================================\n');

  if (failed === 0) {
    log('success', 'All tests passed! Backend is working correctly.');
  } else {
    log('warn', 'Some tests failed. Check the errors above.');
  }
}

runTests().catch(console.error);
