export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function printHtml(title, bodyHtml, options = {}) {
  const pageSize = options.pageSize || 'A4';
  const pageMargin = options.pageMargin || '16mm';
  const shouldAutoPrint = options.autoPrint !== false;
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) return;

  printWindow.document.write(`<!doctype html>
<html>
  <head>
    <title>${escapeHtml(title)}</title>
    <style>
      @page { size: ${pageSize}; margin: ${pageMargin}; }
      * { box-sizing: border-box; }
      html, body { min-height: 100%; }
      body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; background: #e5e7eb; }
      .sheet { width: 100%; }
      .center { text-align: center; }
      .muted { color: #475569; }
      .title { font-size: 24px; font-weight: 700; margin: 0; }
      .subtitle { font-size: 13px; margin: 4px 0 0; }
      .section { margin-top: 22px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; }
      .field { border-bottom: 1px solid #cbd5e1; padding: 7px 0; font-size: 14px; }
      .label { color: #475569; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }
      .value { margin-top: 3px; font-weight: 600; }
      ul { margin: 8px 0 0 18px; padding: 0; font-size: 13px; line-height: 1.55; }
      .sign { margin-top: 54px; display: flex; justify-content: flex-end; }
      .sign-line { width: 220px; border-top: 1px solid #0f172a; text-align: center; padding-top: 8px; font-size: 13px; }
      .certificate { border: 3px solid #0f766e; padding: 34px; min-height: 650px; }
      .cert-title { font-size: 34px; font-weight: 700; margin: 24px 0 8px; }
      .student-name { font-size: 28px; font-weight: 700; margin: 16px 0; }
      .print-note { margin-top: 20px; font-size: 11px; color: #64748b; }
      .print-toolbar { color: #1e3a8a; padding: 12px; text-align: center; background: #eff6ff; font-size: 13px; }
      .print-toolbar button { border: 0; border-radius: 6px; background: #1d4ed8; color: #fff; cursor: pointer; font-weight: 700; padding: 9px 16px; }
      .print-toolbar p { margin: 8px auto 0; max-width: 720px; }
      .certificate-print-page { align-items: center; display: flex; justify-content: center; min-height: calc(100vh - 72px); padding: 10px; }
      .admission-print-page { background: #fff; min-height: 297mm; padding: 16mm; width: 210mm; }
      .receipt-print-toolbar { background: #fff; border-bottom: 1px solid #e2e8f0; color: #334155; padding: 10px 12px; text-align: center; }
      .receipt-print-toolbar button { border: 0; border-radius: 6px; background: #0f766e; color: #fff; cursor: pointer; font-weight: 700; padding: 8px 14px; }
      .receipt-print-toolbar p { font-size: 12px; margin: 7px 0 0; }
      .receipt-print-page { align-items: flex-start; background: #fff; display: flex; justify-content: center; min-height: calc(100vh - 62px); padding: 8mm 0; }
      .payment-receipt { background: #fff; border: 1px solid #0f172a; color: #0f172a; max-height: 140mm; min-height: 0; overflow: hidden; padding: 8mm; width: 180mm; }
      .receipt-header { text-align: center; }
      .receipt-kicker { border: 1px solid #0f172a; display: inline-block; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; margin: 0 0 3mm; padding: 1.2mm 3.5mm; text-transform: uppercase; }
      .receipt-header h1 { font-size: 22px; line-height: 1.12; margin: 0 0 1.2mm; text-transform: uppercase; }
      .receipt-header p { font-size: 11.5px; line-height: 1.32; margin: 0.5mm 0; overflow-wrap: anywhere; }
      .receipt-divider { border-top: 1px dashed #334155; margin: 4.5mm 0; }
      .receipt-details { display: grid; gap: 0; }
      .receipt-row { align-items: start; border-bottom: 1px solid #cbd5e1; display: grid; font-size: 12.5px; gap: 5mm; grid-template-columns: minmax(34mm, 42mm) minmax(0, 1fr); min-height: 7.2mm; padding: 1.35mm 0; }
      .receipt-row span { color: #475569; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
      .receipt-row strong { color: #0f172a; font-size: 13.5px; line-height: 1.3; min-width: 0; overflow-wrap: anywhere; text-align: right; word-break: break-word; }
      .receipt-footer { align-items: flex-end; display: flex; gap: 8mm; justify-content: space-between; margin-top: 12mm; }
      .receipt-note { color: #475569; font-size: 12px; margin: 0; }
      .receipt-signature { min-width: 58mm; text-align: center; }
      .receipt-signature span { border-top: 1px solid #0f172a; display: block; margin-bottom: 2mm; }
      .receipt-signature p { font-size: 12px; font-weight: 700; margin: 0; }
      .landscape-certificate { position: relative; width: 297mm; height: 210mm; overflow: hidden; border: 3mm solid #1d4ed8; background: #fff; color: #10233f; }
      .landscape-certificate::before { content: ""; position: absolute; inset: 7mm; border: 0.65mm solid #2563eb; border-radius: 7mm; pointer-events: none; z-index: 1; }
      .landscape-certificate::after { content: ""; position: absolute; inset: 10mm; border: 0.28mm solid #93c5fd; border-radius: 4mm; pointer-events: none; z-index: 1; }
      .cert-corner { position: absolute; z-index: 2; width: 26mm; height: 26mm; border-color: #1d4ed8; border-style: solid; opacity: 0.95; pointer-events: none; }
      .cert-corner.tl { left: 8mm; top: 8mm; border-width: 1mm 0 0 1mm; border-top-left-radius: 10mm; }
      .cert-corner.tr { right: 8mm; top: 8mm; border-width: 1mm 1mm 0 0; border-top-right-radius: 10mm; }
      .cert-corner.bl { bottom: 8mm; left: 8mm; border-width: 0 0 1mm 1mm; border-bottom-left-radius: 10mm; }
      .cert-corner.br { bottom: 8mm; right: 8mm; border-width: 0 1mm 1mm 0; border-bottom-right-radius: 10mm; }
      .cert-watermark { color: #1d4ed8; font-family: Georgia, "Times New Roman", serif; font-size: 14mm; font-weight: 800; left: 50%; letter-spacing: 0.04em; line-height: 1; opacity: 0.05; position: absolute; text-align: center; top: 52%; transform: translate(-50%, -50%); white-space: nowrap; width: 210mm; z-index: 0; }
      .cert-layout { position: relative; z-index: 3; display: grid; grid-template-columns: 8mm 1fr 42mm; gap: 8mm; height: 100%; padding: 18mm 18mm 16mm; }
      .cert-side { border-radius: 999px; background: linear-gradient(180deg, #1e40af, #2563eb); box-shadow: 0 0 0 0.6mm #bfdbfe; min-width: 0; }
      .cert-main { display: flex; min-width: 0; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; padding: 1mm 0; }
      .cert-kicker { color: #1d4ed8; font-size: 11px; font-weight: 800; letter-spacing: 0.2em; margin: 0; text-transform: uppercase; }
      .cert-heading { color: #1e3a8a; font-family: Georgia, "Times New Roman", serif; font-size: 52px; font-weight: 800; letter-spacing: 0.08em; line-height: 1; margin: 3mm 0 1mm; }
      .cert-institute { font-size: 22px; font-weight: 800; margin: 0; }
      .cert-contact { color: #475569; font-size: 11px; margin: 1mm 0 0; }
      .cert-text { font-family: Georgia, "Times New Roman", serif; font-size: 16px; line-height: 1.55; margin: 3mm 0; max-width: 154mm; }
      .cert-name { border-bottom: 0.75mm solid #1d4ed8; color: #0f172a; display: inline-block; font-size: 32px; font-weight: 800; line-height: 1.12; margin: 2mm 0; min-width: 110mm; padding: 1mm 5mm; }
      .cert-course { background: #eff6ff; border: 0.25mm solid #bfdbfe; border-radius: 1.5mm; color: #1d4ed8; display: inline-block; font-size: 21px; font-weight: 800; margin-top: 1mm; padding: 0.5mm 3mm; }
      .cert-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 2.2mm 8mm; width: 100%; max-width: 154mm; text-align: left; }
      .cert-meta-item { border-bottom: 0.25mm solid #cbd5e1; display: flex; justify-content: space-between; gap: 5mm; font-size: 12px; padding-bottom: 1.4mm; }
      .cert-meta-label { color: #64748b; font-weight: 700; text-transform: uppercase; }
      .cert-meta-value { color: #0f172a; font-weight: 800; text-align: right; }
      .cert-right { display: flex; flex-direction: column; gap: 3mm; justify-content: flex-start; min-width: 0; padding: 7mm 0 1mm; }
      .cert-box { background: #f8fbff; border: 0.45mm solid #93c5fd; border-radius: 2mm; padding: 3mm; }
      .cert-box-title { color: #1d4ed8; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; margin-bottom: 2mm; text-transform: uppercase; }
      .performance-row { display: flex; justify-content: space-between; border-bottom: 0.2mm solid #dbeafe; font-size: 12px; padding: 1.6mm 0; }
      .performance-row:last-child { border-bottom: 0; }
      .performance-row strong { color: #0f172a; }
      .photo-placeholder { align-items: center; align-self: center; background: #f8fafc; border: 0.35mm dashed #93c5fd; color: #64748b; display: flex; font-size: 11px; font-weight: 700; height: 34mm; justify-content: center; text-align: center; width: 27mm; }
      .qr-placeholder { align-items: center; align-self: center; background: #fff; border: 0.45mm solid #60a5fa; box-shadow: inset 0 0 0 1.2mm #fff, inset 0 0 0 1.65mm #bfdbfe; color: #1e3a8a; display: flex; font-size: 9.5px; font-weight: 800; height: 28mm; justify-content: center; padding: 2.5mm; text-align: center; width: 28mm; }
      .photo-img { height: 100%; object-fit: cover; width: 100%; }
      .qr-img { display: block; height: 100%; width: 100%; }
      .cert-serial { align-self: stretch; border-top: 0.25mm solid #bfdbfe; color: #475569; font-size: 10.5px; line-height: 1.5; margin-top: 2mm; padding-top: 3mm; }
      .cert-serial strong { color: #0f172a; }
      @media print {
        @page {
          size: A4 portrait;
          margin: 8mm;
        }
        html,
        body {
          background: white !important;
          margin: 0 !important;
          min-height: 0 !important;
          overflow: hidden !important;
        }
        body * { visibility: hidden !important; }
        .no-print { display: none !important; }
        button, nav, aside.sidebar, .sidebar, .receipt-print-toolbar { display: none !important; }
        .certificate-print-page,
        .certificate-print-page * {
          visibility: visible !important;
        }
        .certificate-print-page {
          background: white !important;
          display: block !important;
          height: 210mm !important;
          left: 0 !important;
          margin: 0 !important;
          min-height: 0 !important;
          overflow: hidden !important;
          padding: 0 !important;
          position: fixed !important;
          top: 0 !important;
          width: 297mm !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .admission-print-page,
        .admission-print-page * {
          visibility: visible !important;
        }
        .admission-print-page {
          background: white !important;
          left: 0 !important;
          margin: 0 !important;
          min-height: 297mm !important;
          overflow: visible !important;
          position: fixed !important;
          top: 0 !important;
          width: 210mm !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .receipt-print-page,
        .receipt-print-page * {
          visibility: visible !important;
        }
        .receipt-print-page {
          align-items: flex-start !important;
          background: white !important;
          display: flex !important;
          justify-content: center !important;
          margin: 0 !important;
          min-height: 0 !important;
          overflow: hidden !important;
          padding: 0 !important;
          position: static !important;
          width: 100% !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .payment-receipt {
          background: white !important;
          border: 1px solid #0f172a !important;
          max-height: 140mm !important;
          min-height: 0 !important;
          overflow: hidden !important;
          page-break-after: avoid !important;
          page-break-inside: avoid !important;
          width: 180mm !important;
        }
        .landscape-certificate { border-color: #1d4ed8; height: 210mm; margin: 0; page-break-after: avoid; page-break-inside: avoid; width: 297mm; }
      }
    </style>
  </head>
  <body>${bodyHtml}</body>
</html>`);
  printWindow.document.close();
  printWindow.focus();
  if (shouldAutoPrint) printWindow.print();
}
