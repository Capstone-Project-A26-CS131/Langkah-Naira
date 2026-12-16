const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const pool = require('../src/config/db');

async function clearSlots() {
  try {
    const res = await pool.query("DELETE FROM therapist_slots WHERE booked_count = 0");
    console.log(`Berhasil menghapus ${res.rowCount} slot yang belum terbooking.`);
  } catch (err) {
    console.error('Gagal menghapus slot:', err);
  } finally {
    await pool.end();
  }
}

clearSlots();
