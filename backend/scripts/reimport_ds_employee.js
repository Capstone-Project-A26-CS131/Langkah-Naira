const { execSync } = require('child_process');
const path = require('path');

try {
  console.log('Menjalankan import terapis dari Data Science (dengan --apply)...');
  execSync('node ' + path.join(__dirname, 'import_ds_employees.js') + ' --apply', { stdio: 'inherit' });

  console.log('Reset dan re-import berhasil!');
} catch (err) {
  console.error('Gagal menjalankan reimport:', err);
  process.exit(1);
}