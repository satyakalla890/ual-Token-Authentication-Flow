const redis = require('redis');

const client = redis.createClient({
    socket: {
        host: process.env.REDIS_HOST || 'cache',
        port: process.env.REDIS_PORT || 6379,
    }
});

client.on('error', (err) => console.log('Redis Client Error', err));

// Connect immediately
(async () => {
    await client.connect();
})();

module.exports = client;
