const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth_middleware');

router.get('/', authenticateToken, (req, res) => {
    const articles = [
        { id: 1, title: 'Article 1', content: '...' },
        { id: 2, title: 'Article 2', content: '...' }
    ];
    res.status(200).json(articles);
});

module.exports = router;
