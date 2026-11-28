// Single source of truth for certificate eligibility so the dashboard,
// certificate report and public verification page can never disagree.

export function getFeeStatus(totalFee, paidAmount) {
  if (totalFee > 0 && paidAmount >= totalFee) return 'Paid';
  if (paidAmount > 0) return 'Partial';
  return 'Pending';
}

export function getCertificateEligibility(student) {
  const totalFee = student.totalFee || 0;
  const paidAmount = student.paidAmount || 0;
  const checks = {
    courseCompleted: student.status === 'Completed',
    examPassed: ['Passed', 'Completed'].includes(student.examStatus),
    attendanceOk: (student.attendancePercentage || 0) >= 80,
    paymentCompleted: student.feeStatus === 'Paid' || (totalFee > 0 && paidAmount >= totalFee)
  };

  return {
    checks,
    eligible: Object.values(checks).every(Boolean),
    dueAmount: Math.max(totalFee - paidAmount, 0)
  };
}

export function getCertificateId(student) {
  return student.certificateId || `DSCI-${String(student._id).slice(-6).toUpperCase()}`;
}
