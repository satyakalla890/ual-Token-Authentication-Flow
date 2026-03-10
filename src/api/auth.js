const express = require('express');
const router = express.Router();
const authService = require('../services/auth_service');

router.post('/register', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(422).json({ error: 'Email and password are required' });
        }
        const user = await authService.registerUser(email, password);
        res.status(201).json(user);
    } catch (error) {
        if (error.status === 422) {
            return res.status(422).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(401).json({ error: 'Email and password are required' });
        }
        const tokens = await authService.loginUser(email, password);
        res.status(200).json(tokens);
    } catch (error) {
        if (error.status === 401) {
            return res.status(401).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/refresh', async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ error: 'Refresh token is required' });
        }
        const tokens = await authService.refreshSession(refreshToken);
        res.status(200).json(tokens);
    } catch (error) {
        if (error.status === 401 || error.status === 403) {
            return res.status(error.status).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/logout', async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ error: 'Refresh token is required' });
        }
        const authHeader = req.headers['authorization'];
        let accessToken = null;
        if (authHeader) {
            accessToken = authHeader.split(' ')[1];
        }
        await authService.logoutUser(refreshToken, accessToken);
        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

module.exports = router;
