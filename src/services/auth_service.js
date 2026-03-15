const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('../config/db');
const redisClient = require('../config/redis');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'your_super_secret_access_key';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your_super_secret_refresh_key';
const ACCESS_EXPIRATION = process.env.JWT_ACCESS_EXPIRATION || '15m';
const REFRESH_EXPIRATION = process.env.JWT_REFRESH_EXPIRATION || '7d';
const MAX_SESSIONS = 5;

// Helper to convert time strings like '15m', '7d', '2s' to milliseconds for DB operations
function parseExpiration(expStr) {
    const match = expStr.match(/^(\d+)([smhd])$/);
    if (!match) return 15 * 60 * 1000; // default 15m
    const amount = parseInt(match[1]);
    const unit = match[2];
    if (unit === 's') return amount * 1000;
    if (unit === 'm') return amount * 60 * 1000;
    if (unit === 'h') return amount * 60 * 60 * 1000;
    if (unit === 'd') return amount * 24 * 60 * 60 * 1000;
    return amount;
}

// Generate tokens
function generateTokens(user) {
    const jti = crypto.randomUUID();
    const refreshJti = crypto.randomUUID();

    const accessToken = jwt.sign(
        { sub: user.id, jti },
        ACCESS_SECRET,
        { expiresIn: ACCESS_EXPIRATION }
    );

    const refreshToken = jwt.sign(
        { sub: user.id, jti: refreshJti },
        REFRESH_SECRET,
        { expiresIn: REFRESH_EXPIRATION }
    );

    return { accessToken, refreshToken, jti };
}

async function enforceSessionLimit(userId) {
    const result = await db.query(
        'SELECT id FROM refresh_tokens WHERE user_id = $1 ORDER BY created_at ASC',
        [userId]
    );

    if (result.rows.length >= MAX_SESSIONS) {
        const tokensToDelete = result.rows.length - MAX_SESSIONS + 1;
        const idsToDelete = result.rows.slice(0, tokensToDelete).map(r => r.id);
        await db.query('DELETE FROM refresh_tokens WHERE id = ANY($1)', [idsToDelete]);
    }
}

async function registerUser(email, password) {
    const check = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (check.rows.length > 0) {
        throw { status: 422, message: 'Email already in use' };
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
        'INSERT INTO users (email, password) VALUES ($1, $2) RETURNING id, email',
        [email, hash]
    );

    return result.rows[0];
}

async function loginUser(email, password) {
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw { status: 401, message: 'Invalid credentials' };
    }

    await enforceSessionLimit(user.id);
    const { accessToken, refreshToken } = generateTokens(user);

    const expiresAt = new Date(Date.now() + parseExpiration(REFRESH_EXPIRATION));
    await db.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [user.id, refreshToken, expiresAt]
    );

    return { accessToken, refreshToken };
}

async function refreshSession(oldRefreshToken) {
    let decoded;
    try {
        decoded = jwt.verify(oldRefreshToken, REFRESH_SECRET);
    } catch (err) {
        throw { status: 401, message: 'Invalid refresh token' };
    }

    // Check if token in DB
    const result = await db.query('SELECT * FROM refresh_tokens WHERE token = $1', [oldRefreshToken]);
    const tokenRecord = result.rows[0];

    if (!tokenRecord) {
        throw { status: 403, message: 'Refresh token invalid or already used' };
    }

    const user = { id: decoded.sub };
    await db.query('DELETE FROM refresh_tokens WHERE id = $1', [tokenRecord.id]);

    const { accessToken, refreshToken } = generateTokens(user);

    const expiresAt = new Date(Date.now() + parseExpiration(REFRESH_EXPIRATION));
    await db.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [user.id, refreshToken, expiresAt]
    );

    return { accessToken, refreshToken };
}

async function logoutUser(oldRefreshToken, currentAccessToken) {
    try {
        // Delete refresh token from DB
        await db.query('DELETE FROM refresh_tokens WHERE token = $1', [oldRefreshToken]);

        // Blacklist access token
        if (currentAccessToken) {
            let decodedAccess;
            try {
                decodedAccess = jwt.verify(currentAccessToken, ACCESS_SECRET, { ignoreExpiration: true });

                if (decodedAccess.jti) {
                    const expirationTime = decodedAccess.exp;
                    const currentTime = Math.floor(Date.now() / 1000);
                    const ttl = expirationTime - currentTime;

                    if (ttl > 0) {
                        await redisClient.setEx(`bl_${decodedAccess.jti}`, ttl, 'blacklisted');
                    }
                } else {
                    // fallback signature blacklisting
                    const parts = currentAccessToken.split('.');
                    if (parts.length === 3) {
                        const signature = parts[2];
                        // get expiration
                        const decodedPayload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                        const expirationTime = decodedPayload.exp;
                        const currentTime = Math.floor(Date.now() / 1000);
                        const ttl = expirationTime - currentTime;
                        if (ttl > 0) {
                            await redisClient.setEx(`bl_sig_${signature}`, ttl, 'blacklisted');
                        }
                    }
                }
            } catch (err) {
                // ignore errors on trying to parse access token on logout
                console.error("Logout: Error inspecting access token", err);
            }
        }
    } catch (e) {
        throw { status: 500, message: 'Logout failed' };
    }
}

module.exports = {
    registerUser,
    loginUser,
    refreshSession,
    logoutUser,
    ACCESS_SECRET
};
