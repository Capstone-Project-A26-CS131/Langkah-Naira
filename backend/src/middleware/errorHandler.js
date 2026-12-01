const multer = require('multer');
const { errorResponse } = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error('Error trace:', err.stack || err);
  }

  if (err instanceof multer.MulterError || err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return errorResponse(res, 'Ukuran file terlalu besar. Maksimal ukuran file adalah 2 MB.', 'FILE_TOO_LARGE', 400);
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return errorResponse(res, 'Field upload file tidak sesuai. Gunakan field "photo".', 'INVALID_FILE_FIELD', 400);
    }
    return errorResponse(res, err.message || 'Gagal memproses file yang diunggah.', 'UPLOAD_ERROR', 400);
  }

  if (err.type === 'entity.parse.failed') {
    return errorResponse(res, 'Format JSON pada request body tidak valid.', 'INVALID_JSON', 400);
  }

  if (err.name === 'TokenExpiredError') {
    return errorResponse(res, 'Token autentikasi telah kadaluarsa, silakan login kembali.', 'TOKEN_EXPIRED', 401);
  }

  if (err.name === 'JsonWebTokenError') {
    return errorResponse(res, 'Token autentikasi tidak valid.', 'INVALID_TOKEN', 401);
  }

  if (err.code === '23505') {
    return errorResponse(res, 'Data duplikat telah ditemukan di sistem.', 'DUPLICATE_ENTRY', 409);
  }

  if (err.code === '23503') {
    return errorResponse(res, 'Relasi data tidak ditemukan atau referensi tidak valid.', 'FOREIGN_KEY_VIOLATION', 400);
  }

  if (err.code === '23514') {
    return errorResponse(res, 'Nilai data tidak memenuhi aturan batasan yang diizinkan.', 'CHECK_CONSTRAINT_VIOLATION', 400);
  }

  if (err.code === '22P02') {
    return errorResponse(res, 'Format tipe data atau parameter tidak valid.', 'INVALID_DATA_FORMAT', 400);
  }

  if (err.code === '23502') {
    return errorResponse(res, 'Field wajib tidak boleh bernilai kosong.', 'NULL_VALUE_VIOLATION', 400);
  }

  if (err.code === '22001') {
    return errorResponse(res, 'Panjang teks melebihi batas maksimal yang diizinkan.', 'DATA_TOO_LONG', 400);
  }

  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'Terjadi kesalahan internal pada server.';

  return errorResponse(
    res,
    message,
    err.errorCode || 'INTERNAL_SERVER_ERROR',
    statusCode
  );
};

module.exports = errorHandler;
