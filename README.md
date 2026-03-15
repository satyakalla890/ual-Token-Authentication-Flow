# Dual-Token Authentication System

A secure REST API built with Node.js and Express featuring a dual-token authentication system using JSON Web Tokens (JWT). This project incorporates robust security patterns including refresh token rotation, token blacklisting via Redis upon logout, and multi-device max-session enforcement.

---

## 🚀 Setup & Execution

### Prerequisites
- [Docker](https://www.docker.com/products/docker-desktop) and Docker Compose installed on your system.

### Build and Run Instructions
The entire application stack (API, PostgreSQL Database, and Redis Cache) is strictly containerized.

1. Clone the repository and navigate to the project directory:
   ```bash
   git clone https://github.com/satyakalla890/ual-Token-Authentication-Flow.git
   cd ual-Token-Authentication-Flow
   ```
2. By default, the required environment configuration is provided in the `.env.example` file.
3. Boot the application using a single command:
   ```bash
   docker-compose up --build -d
   ```
   *The database will instantly be seeded with a default user: `seededuser@example.com` / `password123`.*

---

## 🧪 Automated Testing Process

To make evaluating the project fast and unambiguous, I have created a fully automated test script `test_api.js` that linearly evaluates every core API requirement directly. 

**How to test:**
1. Wait a few seconds for all Docker containers to reach `Healthy` status (or simply verify using `curl http://localhost:3000/health`).
2. Once the application is up, run the testing simulation locally in your terminal:
   ```bash
   node test_api.js
   ```

**What the script validates:**
- [x] Boot health checks (`GET /health`).
- [x] Registrations with proper `422 Unprocessable Entity` duplication prevention.
- [x] Standard logins dynamically caching valid `accessToken` and `refreshToken` hashes.
- [x] Successful authentication gate validation when fetching protected resources (`GET /articles`).
- [x] Blocked scenarios natively triggering `401 Unauthorized` formats for improper or missing token footprints.
- [x] Real-time session resets dynamically acquiring brand new Access & Refresh tokens (`POST /auth/refresh`).
- [x] **Refresh Token Rotation Check:** Validating intentional 401/403 blocks dynamically occurring if the test re-attempts to reuse the old initial refresh token intentionally to intercept vulnerabilities.
- [x] Explicit Token Blacklisting & Session Removals during logouts (`POST /auth/logout`).
- [x] Blocking Access to valid JWTs that are manually blacklisted to verify Redis connectivity.

---

## 📚 API Endpoints Overview

You may also evaluate these endpoints manually via Postman or `curl`:

### 1. Register a new user
**`POST /auth/register`**
```json
{
  "email": "test@example.com",
  "password": "password123"
}
```

### 2. Login to your account
**`POST /auth/login`**
```json
{
  "email": "seededuser@example.com",
  "password": "password123"
}
```
*Returns your `accessToken` and `refreshToken` variables.*

### 3. Fetch Protected Resource
**`GET /articles`**
- **Header Required:** `Authorization: Bearer <your_access_token>`

### 4. Create New Refresh Cycle
**`POST /auth/refresh`**
```json
{
  "refreshToken": "<valid_refresh_token>"
}
```

### 5. Terminate Session & Blacklist Access JWT
**`POST /auth/logout`**
- **Header Recommended:** `Authorization: Bearer <your_access_token>` (for active Redis blacklisting TTL overrides).
```json
{
  "refreshToken": "<valid_refresh_token>"
}
```

---

## Technical Specifications
- **Time To Live Attributes**: Access tokens default to `15m` whereas Resfesh constraints are set strictly natively to `7d` configurable natively via `.env.example`.
- **Max Sessions Tracking**: Re-triggering a login inherently runs an incremental loop against tracking tokens. If the max sessions (current limit=5) limit is reached, it dynamically filters chronologically deleting the oldest active credential cache to circumvent bloating PostgreSQL clusters.
