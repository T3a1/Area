// Connection settings for PostgreSQL, read from the environment.

const { Client, Pool } = require('pg');

const config = {
  host: 'postgresql',
  port: 5432,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
};

const newClient = () => new Client(config);
const newPool = (max) => new Pool({ ...config, max });

module.exports = { newClient, newPool };
