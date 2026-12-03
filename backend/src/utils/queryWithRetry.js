const pool = require('../config/db');

// Retry once on connection reset when serverless compute resumes
const queryWithRetry = async (queryText, params) => {
  try {
    return await pool.query(queryText, params);
  } catch (err) {
    if (
      err.code === 'ECONNRESET' ||
      err.message?.includes('ECONNRESET') ||
      err.message?.includes('Connection terminated')
    ) {
      return await pool.query(queryText, params);
    }
    throw err;
  }
};

module.exports = queryWithRetry;
