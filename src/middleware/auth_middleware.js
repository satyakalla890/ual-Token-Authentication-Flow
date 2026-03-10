const jwt = require('jsonwebtoken');
const redisClient = require('../config/redis');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'your_super_secret_access_key';

async function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const decoded = jwt.verify(token, ACCESS_SECRET);

        // Check if token is blacklisted
        let isBlacklisted = false;
        if (decoded.jti) {
            isBlacklisted = await redisClient.get(`bl_${decoded.jti}`);
        } else {
            const parts = token.split('.');
            if (parts.length === 3) {
                const signature = parts[2];
                isBlacklisted = await redisClient.get(`bl_sig_${signature}`);
            }
        }

        if (isBlacklisted) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
}

module.exports = authenticateToken;
