class AiServiceError extends Error {
  constructor(message, errorCode, statusCode, details = null) {
    super(message);
    this.name = 'AiServiceError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

const logAiError = (context, meta) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[AI Service] ${context}`, meta);
  }
};

const getAiServiceBaseUrl = () => {
  if (process.env.AI_SERVICE_URL !== undefined && process.env.AI_SERVICE_URL.trim() === '') {
    throw new AiServiceError(
      'Konfigurasi alamat layanan AI belum diatur di server.',
      'SERVICE_UNAVAILABLE',
      503
    );
  }
  const rawUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
  return rawUrl.trim().replace(/\/+$/, '');
};

const getAiTimeoutMs = () => {
  const rawTimeout = process.env.AI_SERVICE_TIMEOUT_MS ?? process.env.AI_TIMEOUT_MS;
  const parsed = Number(rawTimeout);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 8000;
};

const normalizeString = (value) => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

const extractUpstreamMessage = (payload) => {
  if (typeof payload?.message === 'string' && payload.message.trim() !== '') {
    return payload.message.trim();
  }
  if (typeof payload?.detail === 'string' && payload.detail.trim() !== '') {
    return payload.detail.trim();
  }
  if (Array.isArray(payload?.detail) && payload.detail.length > 0) {
    const firstMsg = payload.detail[0]?.msg;
    if (typeof firstMsg === 'string' && firstMsg.trim() !== '') {
      return firstMsg.trim();
    }
  }
  return null;
};

const extractRegistrationFromAi = async (rawText) => {
  const baseUrl = getAiServiceBaseUrl();
  const timeoutMs = getAiTimeoutMs();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (process.env.AI_SERVICE_API_KEY && process.env.AI_SERVICE_API_KEY.trim() !== '') {
    headers['X-Internal-API-Key'] = process.env.AI_SERVICE_API_KEY.trim();
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/extract-registration`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ raw_text: rawText }),
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const upstreamMessage = extractUpstreamMessage(payload);

    if (response.status === 422) {
      const errorCode = payload?.error || 'OUT_OF_CONTEXT';
      const message =
        upstreamMessage ||
        'Teks tidak berisi data pendaftaran yang dapat dikenali. Silakan isi formulir secara manual.';
      const details = Array.isArray(payload?.details)
        ? payload.details
        : Array.isArray(payload?.detail)
          ? payload.detail
          : null;
      throw new AiServiceError(message, errorCode, 422, details);
    }

    if (response.status === 503) {
      logAiError('Upstream returned 503', { upstreamMessage });
      throw new AiServiceError(
        upstreamMessage ||
          'Layanan AI sedang tidak tersedia. Silakan isi formulir pendaftaran secara manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    if (!response.ok) {
      logAiError('Upstream non-OK response', { status: response.status, upstreamMessage });
      throw new AiServiceError(
        'Layanan AI sedang mengalami gangguan. Silakan isi formulir pendaftaran secara manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    const rawParsed = payload?.parsed ?? payload?.data?.parsed;
    if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
      logAiError('Invalid parsed payload shape', { status: response.status });
      throw new AiServiceError(
        'Format respons layanan AI tidak valid. Silakan isi formulir pendaftaran secara manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    const normalized = {
      child_name: normalizeString(rawParsed.child_name),
      birth_place: normalizeString(rawParsed.birth_place),
      birth_date: normalizeString(rawParsed.birth_date),
      special_needs_diagnosis: normalizeString(rawParsed.special_needs_diagnosis),
      living_with: normalizeString(rawParsed.living_with),
      parent_phone: normalizeString(rawParsed.parent_phone),
    };

    const hasExtractedData = Object.values(normalized).some((value) => value !== null);
    if (!hasExtractedData) {
      throw new AiServiceError(
        'Teks tidak berisi data pendaftaran yang dapat dikenali. Silakan isi formulir secara manual.',
        'OUT_OF_CONTEXT',
        422
      );
    }

    return normalized;
  } catch (err) {
    if (err instanceof AiServiceError) {
      throw err;
    }
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError' || controller.signal.aborted) {
      logAiError('Request timeout', { timeoutMs });
      throw new AiServiceError(
        'Waktu pemrosesan layanan AI habis (timeout). Silakan isi formulir pendaftaran secara manual.',
        'GATEWAY_TIMEOUT',
        504
      );
    }
    logAiError('Connection failure', { message: err?.message || String(err) });
    throw new AiServiceError(
      'Layanan AI tidak dapat dihubungi saat ini. Silakan isi formulir pendaftaran secara manual.',
      'SERVICE_UNAVAILABLE',
      503
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

const suggestFollowupFromAi = async (missingFields) => {
  const baseUrl = getAiServiceBaseUrl();
  const timeoutMs = getAiTimeoutMs();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (process.env.AI_SERVICE_API_KEY && process.env.AI_SERVICE_API_KEY.trim() !== '') {
    headers['X-Internal-API-Key'] = process.env.AI_SERVICE_API_KEY.trim();
  }

  try {
    const response = await fetch(`${baseUrl}/api/v1/suggest-followup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ missing_fields: missingFields }),
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const upstreamMessage = extractUpstreamMessage(payload);

    if (response.status === 422) {
      const errorCode = payload?.error || 'VALIDATION_ERROR';
      const message =
        upstreamMessage ||
        'Daftar field yang kosong tidak valid. Pastikan 1-6 item dan nama field sesuai kontrak.';
      const details = Array.isArray(payload?.details)
        ? payload.details
        : Array.isArray(payload?.detail)
          ? payload.detail
          : null;
      throw new AiServiceError(message, errorCode, 422, details);
    }

    if (response.status === 503) {
      logAiError('Upstream returned 503', { upstreamMessage });
      throw new AiServiceError(
        upstreamMessage ||
          'Layanan AI sedang tidak tersedia. Silakan tulis pesan manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    if (!response.ok) {
      logAiError('Upstream non-OK response', { status: response.status, upstreamMessage });
      throw new AiServiceError(
        'Layanan AI sedang mengalami gangguan. Silakan tulis pesan manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    const result = payload ?? payload?.data;
    if (!result || typeof result !== 'object' || Array.isArray(result)) {
      logAiError('Invalid followup payload shape', { status: response.status });
      throw new AiServiceError(
        'Format respons layanan AI tidak valid. Silakan tulis pesan manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    const normalized = {
      status: result.status === 'success' ? 'success' : 'success',
      message: typeof result.message === 'string' ? result.message.trim() : '',
      source: result.source === 'ai' ? 'ai' : 'template',
    };

    if (!normalized.message) {
      logAiError('Empty followup message', { status: response.status });
      throw new AiServiceError(
        'Pesan pelengkap kosong. Silakan tulis pesan manual.',
        'SERVICE_UNAVAILABLE',
        503
      );
    }

    return normalized;
  } catch (err) {
    if (err instanceof AiServiceError) {
      throw err;
    }
    if (err?.name === 'AbortError' || err?.name === 'TimeoutError' || controller.signal.aborted) {
      logAiError('Request timeout', { timeoutMs });
      throw new AiServiceError(
        'Waktu pemrosesan layanan AI habis (timeout). Silakan tulis pesan manual.',
        'GATEWAY_TIMEOUT',
        504
      );
    }
    logAiError('Connection failure', { message: err?.message || String(err) });
    throw new AiServiceError(
      'Layanan AI tidak dapat dihubungi saat ini. Silakan tulis pesan manual.',
      'SERVICE_UNAVAILABLE',
      503
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

module.exports = {
  AiServiceError,
  extractRegistrationFromAi,
  suggestFollowupFromAi,
};