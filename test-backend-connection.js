#!/usr/bin/env node

/**
 * Script to test backend connectivity and endpoints
 * Run with: node test-backend-connection.js
 */

const SERVER_HOST = '192.168.1.52';
const SERVER_PORT = '3000';
const BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`;

async function testEndpoint(endpoint, description) {
    console.log(`\n🔍 Testing: ${description}`);
    console.log(`   URL: ${BASE_URL}${endpoint}`);

    try {
        const response = await fetch(`${BASE_URL}${endpoint}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            console.log(`   ❌ Failed: HTTP ${response.status}`);
            return false;
        }

        const contentType = response.headers.get('content-type');
        let data;

        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
            console.log(`   ✅ Success (JSON):`, JSON.stringify(data, null, 2).substring(0, 200));
        } else {
            const text = await response.text();
            console.log(`   ✅ Success (${contentType}):`, text.substring(0, 100));
        }

        return true;
    } catch (error) {
        console.log(`   ❌ Error: ${error.message}`);
        return false;
    }
}

async function main() {
    console.log('='.repeat(60));
    console.log('🚀 VeoTrans Backend Connection Test');
    console.log('='.repeat(60));
    console.log(`Server: ${BASE_URL}`);

    const tests = [
        { endpoint: '/health', description: 'Health Check' },
        { endpoint: '/config', description: 'System Config' },
        { endpoint: '/themes?dir=videos', description: 'Videos List' },
        { endpoint: '/themes/grouped', description: 'Grouped Media' },
    ];

    let passed = 0;
    let failed = 0;

    for (const test of tests) {
        const result = await testEndpoint(test.endpoint, test.description);
        if (result) {
            passed++;
        } else {
            failed++;
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log(`📊 Results: ${passed} passed, ${failed} failed`);
    console.log('='.repeat(60));

    if (failed === tests.length) {
        console.log('\n⚠️  Backend appears to be offline or unreachable');
        console.log('   Please ensure:');
        console.log('   1. Backend server is running');
        console.log('   2. Server is accessible at', BASE_URL);
        console.log('   3. Firewall allows connections on port', SERVER_PORT);
    }
}

main().catch(console.error);
