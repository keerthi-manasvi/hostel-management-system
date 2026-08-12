import pool from './db.js'; // Adjust path if your connection file has a different name

async function checkDatabase() {
  try {
    const [rows] = await pool.query('SELECT * FROM blocks');
    console.log('✅ Connected successfully! Your blocks table is accessible.');
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  } finally {
    await pool.end();
  }
}

checkDatabase();
