# Dual-Token Authentication System

A secure REST API with a dual-token authentication system (access and refresh tokens). 

## Setup and Quick Start

1. Ensure Docker and Docker Compose are installed on your system.
2. Clone this repository and `cd` into the project directory.
3. The `.env.example` file highlights required environment variables. It has default values and the `.env` is loaded automatically by docker-compose from the env_file section.
4. Run the following command to build the containers, deploy the database, Redis cache, and Node.js application:

```bash
docker-compose up --build
```

The server will be available at `http://localhost:3000`. The database will be seeded automatically on first run with a sample user `seededuser@example.com` / `password123`.

## API Endpoints

### 1. Register User
- **URL:** `POST /auth/register`
- **Body:**
  ```json
  {
    "email": "test@example.com",
    "password": "password123"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "id": 1,
    "email": "test@example.com"
  }
  ```

### 2. Login User
- **URL:** `POST /auth/login`
- **Body:**
  ```json
  {
    "email": "seededuser@example.com",
    "password": "password123"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "accessToken": "<jwt_access_token>",
    "refreshToken": "<jwt_refresh_token>"
  }
  ```

### 3. Access Protected Route
- **URL:** `GET /articles`
- **Headers:** `Authorization: Bearer <access_token>`
- **Response (200 OK):**
  ```json
  [
    { "id": 1, "title": "Article 1", "content": "..." },
    { "id": 2, "title": "Article 2", "content": "..." }
  ]
  ```

### 4. Refresh Token
- **URL:** `POST /auth/refresh`
- **Body:**
  ```json
  {
    "refreshToken": "<valid_refresh_token>"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "accessToken": "<new_jwt_access_token>",
    "refreshToken": "<new_jwt_refresh_token>"
  }
  ```

### 5. Logout User
- **URL:** `POST /auth/logout`
- **Body:**
  ```json
  {
    "refreshToken": "<valid_refresh_token>"
  }
  ```
- **Response (204 No Content)**

## Features
- **Token Generation:** Access token valid for 15m, Refresh token valid for 7d (configurable via Env).
- **Refresh Token Rotation:** On refresh, old tokens are invalidated.
- **Session Limits:** Max 5 active sessions per user using oldest active session termination.
- **Logout blacklisting:** Redis is used to blacklist access tokens until they naturally expire.
