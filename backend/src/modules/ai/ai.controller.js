const { successResponse, errorResponse } = require('../../utils/response');
const { extractRegistrationFromAi, AiServiceError } = require('./ai.service');

// Ekstraksi teks pendaftaran menggunakan AI Microservice (Wrapper)
const extractRegistration = async (req, res, next) => {
  try {
    const { raw_text } = req.body;
    const parsed = await extractRegistrationFromAi(raw_text);

    return successResponse(
      res,
      'Ekstraksi data pendaftaran berhasil diproses.',
      { parsed },
      200
    );
  } catch (err) {
    if (err instanceof AiServiceError) {
      if (err.details) {
        return res.status(err.statusCode).json({
          success: false,
          error: err.errorCode,
          message: err.message,
          details: err.details,
        });
      }
      return errorResponse(res, err.message, err.errorCode, err.statusCode);
    }
    next(err);
  }
};

module.exports = {
  extractRegistration,
};