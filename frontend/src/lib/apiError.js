export function getFriendlyApiError(
  error,
  fallbackMessage = "Terjadi kendala. Silakan coba beberapa saat lagi.",
) {
  const status = error?.response?.status;
  const errorCode = error?.response?.data?.error;
  const rawMessage = error?.response?.data?.message || "";
  const details = error?.response?.data?.details;

  if (Array.isArray(details) && details.length > 0) {
    return details.map((detail) => detail.message).join(" ");
  }

  if (!error?.response) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.";
  }

  if (
    errorCode === "ROUTE_NOT_FOUND" ||
    (status === 404 && /endpoint\b/i.test(rawMessage))
  ) {
    return "Fitur ini belum aktif di server saat ini. Pastikan pembaruan backend sudah diterapkan.";
  }

  if (status >= 500 || errorCode === "INTERNAL_SERVER_ERROR") {
    return "Server sedang mengalami gangguan sementara. Silakan coba kembali beberapa saat lagi.";
  }

  if (status === 429) {
    return (
      rawMessage ||
      "Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi."
    );
  }

  return rawMessage || fallbackMessage;
}
