const http = require('http');

const BASE_URL = 'http://localhost:3000';

function makeRequest(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
            }
        };

        if (token) {
            options.headers['Authorization'] = `Bearer ${token}`;
        }

        if (body) {
            const bodyString = JSON.stringify(body);
            options.headers['Content-Length'] = Buffer.byteLength(bodyString);
        }

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsedData = data;
                try {
                    if (data) parsedData = JSON.parse(data);
                } catch (e) { }
                resolve({ status: res.statusCode, data: parsedData });
            });
        });

        req.on('error', reject);

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log("🚀 Starting simple automated API tests...\n");

    try {
        // 1. Check Health
        process.stdout.write("1. Testing Health Endpoint... ");
        let res = await makeRequest('GET', '/health');
        if (res.status === 200) console.log("✅ Passed");
        else throw new Error("Health check failed");

        // 2. Register a new user
        process.stdout.write("2. Testing User Registration... ");
        const randomEmail = `testuser_${Date.now()}@example.com`;
        res = await makeRequest('POST', '/auth/register', { email: randomEmail, password: 'password123' });
        if (res.status === 201) console.log("✅ Passed");
        else throw new Error(`Registration failed: ${JSON.stringify(res.data)}`);

        // 3. Login User
        process.stdout.write("3. Testing User Login... ");
        res = await makeRequest('POST', '/auth/login', { email: randomEmail, password: 'password123' });
        if (res.status === 200 && res.data.accessToken) console.log("✅ Passed");
        else throw new Error("Login failed");

        let accessToken = res.data.accessToken;
        let refreshToken = res.data.refreshToken;

        // 4. Access Protected Route (Valid Token)
        process.stdout.write("4. Testing Protected Route (Valid Token)... ");
        res = await makeRequest('GET', '/articles', null, accessToken);
        if (res.status === 200) console.log("✅ Passed");
        else throw new Error("Protected route access failed");

        // 5. Access Protected Route (No Token)
        process.stdout.write("5. Testing Protected Route Context (No Token)... ");
        res = await makeRequest('GET', '/articles');
        if (res.status === 401) console.log("✅ Passed (Successfully blocked)");
        else throw new Error("Expected 401 but got " + res.status);

        // 6. Refresh Tokens
        process.stdout.write("6. Testing Token Refresh... ");
        res = await makeRequest('POST', '/auth/refresh', { refreshToken: refreshToken });
        if (res.status === 200 && res.data.accessToken) console.log("✅ Passed");
        else throw new Error("Refresh failed");

        const oldRefreshToken = refreshToken;
        accessToken = res.data.accessToken;
        refreshToken = res.data.refreshToken;

        // 7. Test Refresh Token Rotation (Using old token should fail)
        process.stdout.write("7. Testing Refresh Token Rotation (Old Token Blocked)... ");
        res = await makeRequest('POST', '/auth/refresh', { refreshToken: oldRefreshToken });
        if (res.status === 403 || res.status === 401) console.log("✅ Passed (Successfully blocked old token)");
        else throw new Error("Expected block but succeeded");

        // 8. Test Logout
        process.stdout.write("8. Testing Logout (Token Blacklisting)... ");
        res = await makeRequest('POST', '/auth/logout', { refreshToken: refreshToken }, accessToken);
        if (res.status === 204) console.log("✅ Passed");
        else throw new Error("Logout failed");

        // 9. Protect Route with Blacklisted Token
        process.stdout.write("9. Testing Access with Blacklisted Token... ");
        res = await makeRequest('GET', '/articles', null, accessToken);
        if (res.status === 401) console.log("✅ Passed (Successfully blocked logged-out token)");
        else throw new Error("Expected block but succeeded");

        console.log("\n🎉 All core tests passed successfully! The application logic works perfectly.");

    } catch (err) {
        console.log(`\n❌ Test Failed: ${err.message}`);
        console.log("Make sure your docker containers are running! (docker-compose up -d)");
    }
}

runTests();
