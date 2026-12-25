import { Lead } from '../models/Lead.js';
import { httpError, pick } from '../utils/pick.js';
import mongoose from 'mongoose';

const LEAD_FIELDS = [
  'name', 'phone', 'email', 'interestedCourse', 'source', 'requestType', 'message',
  'preferredDate', 'preferredTime', 'courseId', 'status', 'notes', 'nextFollowUpDate', 'followUpStatus'
];

function cleanLeadPayload(body) {
  const payload = pick(body, LEAD_FIELDS);
  for (const field of ['nextFollowUpDate', 'courseId']) {
    if (payload[field] === '') payload[field] = undefined;
  }
  return payload;
}

function assertId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(400, 'Invalid lead id');
}

export async function listLeads(req, res) {
  const leads = await Lead.find().sort({ createdAt: -1 });
  res.json(leads);
}

export async function createLead(req, res) {
  const lead = await Lead.create(cleanLeadPayload(req.body));
  res.status(201).json(lead);
}

export async function updateLead(req, res) {
  assertId(req.params.id);
  const lead = await Lead.findByIdAndUpdate(req.params.id, cleanLeadPayload(req.body), {
    returnDocument: 'after',
    runValidators: true
  });

  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  res.json(lead);
}

export async function deleteLead(req, res) {
  assertId(req.params.id);
  const lead = await Lead.findByIdAndDelete(req.params.id);

  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  res.json({ message: 'Lead deleted' });
}
