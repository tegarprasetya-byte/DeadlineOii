const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.DATABASE_URL) {
  console.warn('[PERINGATAN] DATABASE_URL belum diatur di file .env');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => {
  console.error('Kesalahan tak terduga pada pool PostgreSQL:', err.message);
});

const query = (text, params) => pool.query(text, params);

module.exports = { pool, query };
