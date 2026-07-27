import { Lead } from '../models/Lead.js';

export async function listLeads(req, res) {
  const leads = await Lead.find().sort({ createdAt: -1 });
  res.json(leads);
}

export async function createLead(req, res) {
  const lead = await Lead.create(req.body);
  res.status(201).json(lead);
}

export async function updateLead(req, res) {
  const lead = await Lead.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });

  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  res.json(lead);
}

export async function deleteLead(req, res) {
  const lead = await Lead.findByIdAndDelete(req.params.id);

  if (!lead) return res.status(404).json({ message: 'Lead not found' });
  res.json({ message: 'Lead deleted' });
}
