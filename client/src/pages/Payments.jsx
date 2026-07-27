import React from "react";
import { useEffect, useMemo, useState } from 'react';
import { api, getUser } from '../api/client.js';
import CrudTable from '../components/CrudTable.jsx';
import FormCard from '../components/FormCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { exportCsv } from '../utils/exportCsv.js';
import { escapeHtml, printHtml } from '../utils/print.js';

const emptyForm = {
  student: '',
  amount: '',
  mode: 'Cash',
  paymentDate: '',
  remarks: ''
};

export default function Payments() {
  const [students, setStudents] = useState([]);
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [paymentDateFilter, setPaymentDateFilter] = useState('');

  async function loadPayments() {
    const data = await api('/payments');
    setStudents(data.students);
    setPayments(data.payments);
  }

  useEffect(() => {
    loadPayments().catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    await api('/payments', {
      method: 'POST',
      body: JSON.stringify({ ...form, amount: Number(form.amount) })
    });
    setForm(emptyForm);
    await loadPayments();
  }

  async function handleDelete(id) {
    await api(`/payments/${id}`, { method: 'DELETE' });
    await loadPayments();
  }

  const filteredStudents = useMemo(() => {
    const term = search.toLowerCase();
    return students.filter((student) => {
      const matchesSearch = [student.name, student.phone, student.course].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesPayment = !paymentFilter || student.paymentStatus === paymentFilter;
      return matchesSearch && matchesPayment;
    });
  }, [students, search, paymentFilter]);

  const filteredPayments = useMemo(() => {
    const term = search.toLowerCase();
    return payments.filter((payment) => {
      const student = payment.student || {};
      const matchesSearch = [student.name, student.phone, student.course, payment.mode, payment.remarks].some((value) =>
        String(value || '').toLowerCase().includes(term)
      );
      const matchesPayment = !paymentFilter || student.feeStatus === paymentFilter;
      const matchesDate = !paymentDateFilter || (payment.paymentDate ? payment.paymentDate.slice(0, 10) === paymentDateFilter : false);
      return matchesSearch && matchesPayment && matchesDate;
    });
  }, [payments, search, paymentFilter, paymentDateFilter]);

  function exportPayments() {
    exportCsv('payments-export.csv', filteredPayments, [
      { label: 'Student Name', value: (row) => row.student?.name },
      { label: 'Course', value: (row) => row.student?.course },
      { label: 'Total Fee', value: (row) => row.student?.totalFee || 0 },
      { label: 'Paid Amount', value: (row) => row.student?.paidAmount || 0 },
      { label: 'Due Amount', value: (row) => Math.max((row.student?.totalFee || 0) - (row.student?.paidAmount || 0), 0) },
      { label: 'Payment Mode', value: (row) => row.mode },
      { label: 'Payment Date', value: (row) => (row.paymentDate ? row.paymentDate.slice(0, 10) : '') },
      { label: 'Receipt No.', value: (row) => getReceiptNumber(row) }
    ]);
  }

  function formatCurrency(value) {
    return `Rs ${Number(value || 0).toLocaleString('en-IN')}`;
  }

  function formatDate(value) {
    if (!value) return new Date().toLocaleDateString('en-IN');
    return new Date(value).toLocaleDateString('en-IN');
  }

  function getReceiptNumber(payment) {
    return `RCPT-${String(payment._id || '').slice(-8).toUpperCase() || Date.now()}`;
  }

  function printReceipt(payment) {
    const student = payment.student || {};
    const user = getUser();
    const totalFee = Number(student.totalFee || 0);
    const paidAmount = Number(payment.amount || 0);
    const totalPaid = Number(student.paidAmount || 0);
    const dueAmount = Math.max(totalFee - totalPaid, 0);
    const receiptNumber = getReceiptNumber(payment);

    const details = [
      ['Receipt No.', receiptNumber],
      ['Student Name', student.name || 'Student'],
      ['Course Name', student.course || ''],
      ['Total Fee', formatCurrency(totalFee)],
      ['Paid Amount', formatCurrency(paidAmount)],
      ['Due Amount', formatCurrency(dueAmount)],
      ['Payment Mode', payment.mode || 'Cash'],
      ['Payment Date', formatDate(payment.paymentDate)],
      ['Received By', user?.name || 'DS Computer Institute']
    ];

    const detailRows = details
      .map(
        ([label, value]) => `
          <div class="receipt-row">
            <span>${escapeHtml(label)}</span>
            <strong>${escapeHtml(value)}</strong>
          </div>
        `
      )
      .join('');

    const body = `
      <div class="receipt-print-toolbar no-print">
        <button type="button" onclick="window.print()">Print Receipt</button>
        <p>Turn off Headers and Footers, enable Background graphics, select A4 portrait.</p>
      </div>
      <div class="receipt-print-page">
        <section class="payment-receipt">
          <header class="receipt-header">
            <p class="receipt-kicker">Payment Receipt</p>
            <h1>DS Computer Institute</h1>
            <p>Thana Road, Dhupguri, West Bengal</p>
            <p>Call: 7679004777 | WhatsApp: 8327587395</p>
          </header>
          <div class="receipt-divider"></div>
          <div class="receipt-details">${detailRows}</div>
          <div class="receipt-footer">
            <div>
              <p class="receipt-note">Thank you for your payment.</p>
            </div>
            <div class="receipt-signature">
              <span></span>
              <p>Authorized Signature</p>
            </div>
          </div>
        </section>
      </div>
    `;

    printHtml(`Receipt - ${student.name || receiptNumber}`, body, {
      pageSize: 'A4 portrait',
      pageMargin: '8mm',
      autoPrint: false
    });
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <FormCard title="Add Payment" onSubmit={handleSubmit} submitLabel="Save Payment" onReset={() => setForm(emptyForm)}>
        <select value={form.student} onChange={(e) => setForm({ ...form, student: e.target.value })} required>
          <option value="">Select student</option>
          {students.map((student) => (
            <option key={student._id} value={student._id}>
              {student.name} - {student.course}
            </option>
          ))}
        </select>
        <input placeholder="Paid amount" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
        <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
          <option>Cash</option>
          <option>UPI</option>
          <option>Bank</option>
          <option>Other</option>
        </select>
        <input type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
        <input className="sm:col-span-2" placeholder="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
      </FormCard>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-4">
          <input placeholder="Search name, phone, course" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="">All payments</option>
            <option>Pending</option>
            <option>Partial</option>
            <option>Paid</option>
          </select>
          <input type="date" value={paymentDateFilter} onChange={(e) => setPaymentDateFilter(e.target.value)} />
          <button type="button" onClick={exportPayments} className="rounded-md bg-ink px-4 py-2 font-semibold text-white">
            Export Payments
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold text-ink">Student Payment Summary</h3>
        <CrudTable
          columns={[
            { key: 'name', label: 'Student' },
            { key: 'course', label: 'Course' },
            { key: 'totalFee', label: 'Total', render: (row) => `Rs ${row.totalFee || 0}` },
            { key: 'paidAmount', label: 'Paid', render: (row) => `Rs ${row.paidAmount || 0}` },
            { key: 'dueAmount', label: 'Due', render: (row) => `Rs ${row.dueAmount || 0}` },
            { key: 'paymentStatus', label: 'Status', render: (row) => <StatusBadge>{row.paymentStatus}</StatusBadge> }
          ]}
          rows={filteredStudents}
          onEdit={() => {}}
          onDelete={() => {}}
          hideActions
        />
      </section>

      <section className="space-y-3">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-ink">Installment History</h3>
          <p className="text-xs text-slate-500">
            Print setup: Turn off Headers and Footers, enable Background graphics, select A4 portrait.
          </p>
        </div>
        <CrudTable
          columns={[
            { key: 'student', label: 'Student', render: (row) => row.student?.name || 'Student' },
            { key: 'amount', label: 'Amount', render: (row) => `Rs ${row.amount}` },
            { key: 'mode', label: 'Mode' },
            { key: 'paymentDate', label: 'Date', render: (row) => (row.paymentDate ? row.paymentDate.slice(0, 10) : '') },
            { key: 'remarks', label: 'Remarks' }
          ]}
          rows={filteredPayments}
          onDelete={handleDelete}
          renderActions={(row) => (
            <button
              type="button"
              onClick={() => printReceipt(row)}
              className="ml-2 rounded-md bg-brand/10 px-3 py-1.5 font-medium text-brand hover:bg-brand/20"
            >
              Print Receipt
            </button>
          )}
        />
      </section>
    </div>
  );
}
