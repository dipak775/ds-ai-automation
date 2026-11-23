export function buildCertificateVerificationUrl(certificateId) {
  const baseUrl = (import.meta.env.VITE_CERTIFICATE_VERIFY_BASE_URL || window.location.origin).replace(/\/+$/, '');
  return `${baseUrl}/verify-certificate/${encodeURIComponent(certificateId)}`;
}
