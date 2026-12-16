// Resets database schema and seeds initial accounts.

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const pool = require('../src/config/db');

const runReset = async () => {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL belum dikonfigurasi di environment atau file .env.');
    process.exitCode = 1;
    return;
  }

  const isForced = process.argv.includes('--force') || process.env.CONFIRM_DB_RESET === 'true';
  if (process.env.NODE_ENV === 'production' && !isForced) {
    console.error('Dibatalkan: reset database di production membutuhkan flag --force atau CONFIRM_DB_RESET=true.');
    process.exitCode = 1;
    return;
  }

  const client = await pool.connect();
  console.log('Memulai proses reset database...');

  try {
    await client.query('BEGIN');

    console.log('Menghapus tabel lama jika ada...');
    await client.query(`
      DROP TABLE IF EXISTS bookings CASCADE;
      DROP TABLE IF EXISTS therapist_slots CASCADE;
      DROP TABLE IF EXISTS therapists CASCADE;
      DROP TABLE IF EXISTS students CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
    `);
    console.log('Tabel lama berhasil dibersihkan.');

    const migrationsDir = path.join(__dirname, '../migrations');
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      console.log(`Menjalankan migrasi DDL (${file})...`);
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      // Beberapa migration (007, 008) punya BEGIN/COMMIT sendiri. Karena script ini
      // sudah wrap semua dalam satu transaksi outer, BEGIN/COMMIT internal akan
      // error (nested transaction). Strip sebelum eksekusi.
      const cleanSql = migrationSql
        .replace(/^\s*BEGIN\s*;/gim, '')
        .replace(/^\s*COMMIT\s*;/gim, '');
      await client.query(cleanSql);
    }
    console.log('Seluruh tabel migrasi berhasil dibuat ulang.');

    console.log('Memasukkan seed akun awal (seed_admin.sql)...');
    const seedPath = path.join(__dirname, '../seeds/seed_admin.sql');
    const seedSql = fs.readFileSync(seedPath, 'utf-8');
    await client.query(seedSql);
    console.log('Seed akun admin & terapis berhasil dimasukkan.');

    await client.query('COMMIT');
    console.log('Databaseberhasil di-reset dan di-seed ulang.');
    console.log('Akun Seed Tersedia:');
    console.log('Admin    : admin@lknaira.id     | Password: Admin@1234');
    console.log('Therapist: terapis.a@lknaira.id | Password: Admin@1234');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('Gagal melakukan reset database:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

runReset();
