const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const pool = require('../src/config/db');

async function clearSlots() {
  try {
    // Menghapus hanya slot 60 menit (durasi 1 jam) yang belum terbooking
    const res = await pool.query("DELETE FROM therapist_slots WHERE booked_count = 0 AND (end_time - start_time) = interval '1 hour'");
    console.log(`Berhasil menghapus ${res.rowCount} slot 60 menit yang belum terbooking.`);
  } catch (err) {
    console.error('Gagal menghapus slot:', err);
  } finally {
    await pool.end();
  }
}

clearSlots();
