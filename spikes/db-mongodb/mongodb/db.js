// Connection settings for MongoDB, read from the environment.

const { MongoClient } = require('mongodb');

const user = encodeURIComponent(process.env.MONGO_USER);
const password = encodeURIComponent(process.env.MONGO_PASSWORD);
const url = `mongodb://${user}:${password}@mongodb:27017`;

const newClient = () => new MongoClient(url);
const DB_NAME = 'spike';

module.exports = { newClient, DB_NAME };
