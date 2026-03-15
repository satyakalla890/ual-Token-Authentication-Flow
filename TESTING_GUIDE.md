# Evaluation & Testing Guide

This guide is for the proctor to evaluate all the core requirements of the Dual-Token Authentication Project. You can use standard HTTP clients like [Postman](https://www.postman.com/downloads/), [Insomnia](https://insomnia.rest/), or `curl`.

## Preparation

Ensure your Docker environment is clean, then build and start the application:

```bash
docker-compose down -v
docker-compose up --build -d
```

Confirm that the application is fully running (which satisfies **Requirement #1 & #2** regarding containerization and `.env` setup):

```bash
curl http://localhost:3000/health
```
*(Should return `{"status":"healthy"}` indicating database & cache connectivity)*

---

## Testing Core Requirements

### 1. Database Seeding & Schema (Requirement #3)
The container setup automatically sources `seeds/01_users.sql` building the schema and injecting a preset user.
- **Verification:** You can optionally attach to the PostreSQL container and review that `users` and `refresh_tokens` are provisioned.
  ```bash
  docker exec -it <db_container_name> psql -U testuser -d newsdb -c "\dt"
  ```

### 2. User Registration (Requirement #4)
Register a new valid user.
- **Endpoint:** `POST http://localhost:3000/auth/register`
- **Body (JSON):**
  ```json
  {
      "email": "test1@example.com",
      "password": "password123"
  }
  ```
- **Expect:** `201 Created` with a user ID and email.
- **Duplicate Test:** Send the exact request again, and verify you get an HTTP `422 Unprocessable Entity` ("Email already in use").

### 3. User Login & Token Pair (Requirement #5)
Login with the seeded user.
- **Endpoint:** `POST http://localhost:3000/auth/login`
- **Body (JSON):**
  ```json
  {
      "email": "seededuser@example.com",
      "password": "password123"
  }
  ```
- **Expect:** `200 OK` exposing `accessToken` and `refreshToken` variables in the JSON body. Copy both strings; you'll need them for the subsequent steps.

### 4. Authenticated Request Approval (Requirement #6)
Use your acquired `accessToken`.
- **Endpoint:** `GET http://localhost:3000/articles`
- **Headers:** `Authorization: Bearer <your_access_token>`
- **Expect:** `200 OK` alongside the hardcoded array of articles.

### 5. Access Rejections & Expiry (Requirement #7 & #8)
- Attempt accessing `/articles` without an Authorization header, or with `Bearer invalid_garbage`.
  - **Expect:** `401 Unauthorized`.
- **Expiry Test:** Check your `.env` configuration (e.g. `JWT_ACCESS_EXPIRATION=2s`). If altered to 2 seconds, login, acquire the token, wait 3 seconds, and submit the request.
  - **Expect:** `401 Unauthorized` proving proper expiration.

### 6. Refresh Token Implementation (Requirement #9)
Swap the `refreshToken` for a brand new pair.
- **Endpoint:** `POST http://localhost:3000/auth/refresh`
- **Body (JSON):**
  ```json
  {
      "refreshToken": "<your_refresh_token_here>"
  }
  ```
- **Expect:** `200 OK` outputting a fresh valid `accessToken` & `refreshToken`.

### 7. Refresh Token Rotation Enforcement (Requirement #10)
Use the *exact same* initial `refreshToken` used in Step 6.
- **Endpoint:** `POST http://localhost:3000/auth/refresh`
- **Body (JSON):** The same JSON body payload as prior.
- **Expect:** `403 Forbidden` ("Refresh token invalid or already used").

### 8. Session Limitation (Max 5) (Requirements #11 & #12)
- Re-trigger the **Login** request (`POST /auth/login`) **5 times**. 
- Attempt the identical **Login Request** a **6th time**.
- Check database tracking: The backend deletes the oldest cached token sequence automatically to keep a ceiling rate of max *5 concurrent sessions* for that specific user.

### 9. Secure Logout (Requirement #13)
Submit your most recent valid `refreshToken` to destroy the session.
- **Endpoint:** `POST http://localhost:3000/auth/logout`
- **Headers:** `Authorization: Bearer <your_current_access_token>`
- **Body (JSON):**
  ```json
  {
      "refreshToken": "<your_current_refresh_token>"
  }
  ```
- **Expect:** `204 No Content`. The session backend logic invalidates the token in PostgreSQL.

### 10. Redis Token Blacklisting (Requirement #14)
Take the *same `accessToken`* supplied to the logout request, and immediately attempt fetching resources.
- **Endpoint:** `GET http://localhost:3000/articles`
- **Headers:** `Authorization: Bearer <your_current_access_token>`
- **Expect:** `401 Unauthorized`. Even though the JWT signature hasn't organically naturally expired, Redis has stored it via TTL as "blacklisted" resulting in an immediate server rejection string.
