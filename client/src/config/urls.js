const localAdminBaseUrl = 'http://localhost:5173';

export function buildCertificateVerificationUrl(certificateId) {
  const baseUrl = (import.meta.env.VITE_CERTIFICATE_VERIFY_BASE_URL || localAdminBaseUrl).replace(/\/+$/, '');
  return `${baseUrl}/verify-certificate/${encodeURIComponent(certificateId)}`;
}
