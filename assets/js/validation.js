// Minimal JOC-15 boundary validation. JOC-36 can extend this shared contract.
// JOC-30: normalizes optional benefit and leave descriptions without inventing monetary values or converting Unlimited PTO.
// JOC-34: work and growth details are optional text; work arrangement must be one of the listed choices.
import { OFFER_IDS, WORK_ARRANGEMENTS, OPTIONAL_TEXT_FIELDS } from './model.js';

export function validateOffers(offers) {
  if (!Array.isArray(offers) || offers.length !== 2 || offers.some((offer, index) => offer?.id !== OFFER_IDS[index])) throw new Error('Expected independent offers a and b.');
  const errors = [];
  for (const offer of offers) {
    for (const [field, title] of [['company', 'company or offer name'], ['role', 'job title']]) {
      const value = offer[field];
      if (typeof value !== 'string' || !value.trim()) errors.push({ id: offer.id, field, message: `Enter a ${title}.` });
      else if (value.length > 120) errors.push({ id: offer.id, field, message: 'Use no more than 120 characters.' });
    }
    const raw = offer.baseSalary;
    const amount = typeof raw === 'string' ? Number(raw.trim()) : NaN;
    if (typeof raw !== 'string' || !raw.trim() || !Number.isFinite(amount) || amount < 0 || amount > Number.MAX_SAFE_INTEGER / 100 || !/^\d+(?:\.\d{1,2})?$/.test(raw.trim())) {
      errors.push({ id: offer.id, field: 'baseSalary', message: 'Enter a nonnegative annual salary using numbers and up to two decimal places.' });
    }
    const bonus = offer.bonusAmount ?? '';
    if (typeof bonus !== 'string' || (bonus.trim() && (!/^\d+(?:\.\d{1,2})?$/.test(bonus.trim()) || !Number.isFinite(Number(bonus)) || Number(bonus) > Number.MAX_SAFE_INTEGER / 100))) {
      errors.push({ id: offer.id, field: 'bonusAmount', message: 'Enter a nonnegative bonus in USD with up to two decimal places, or leave it blank.' });
    }
    for (const [field, , maxLen] of OPTIONAL_TEXT_FIELDS) {
      const value = offer[field] ?? '';
      if (typeof value !== 'string') errors.push({ id: offer.id, field, message: 'Must be text.' });
      else if (value.length > maxLen) errors.push({ id: offer.id, field, message: `Use no more than ${maxLen} characters.` });
    }
    const arrangement = offer.workArrangement ?? '';
    if (arrangement !== '' && !WORK_ARRANGEMENTS.includes(arrangement)) {
      errors.push({ id: offer.id, field: 'workArrangement', message: 'Choose remote, hybrid, or in office, or leave it blank.' });
    }
  }
  return { valid: errors.length === 0, errors };
}

export function normalizeOffers(offers) {
  const result = validateOffers(offers);
  if (!result.valid) throw new Error('Cannot normalize invalid offers.');
  return offers.map(offer => ({
    ...offer,
    company: offer.company.trim(),
    role: offer.role.trim(),
    baseSalary: Number(offer.baseSalary),
    bonusAmount: (offer.bonusAmount ?? '').trim() === '' ? null : Number(offer.bonusAmount),
    bonusConditions: (offer.bonusConditions ?? '').trim(),
    equityType: (offer.equityType ?? '').trim(),
    equityGrant: (offer.equityGrant ?? '').trim(),
    equityVesting: (offer.equityVesting ?? '').trim(),
    healthcare: (offer.healthcare ?? '').trim(),
    retirementMatch: (offer.retirementMatch ?? '').trim(),
    vacationLeave: (offer.vacationLeave ?? '').trim(),
    sickLeave: (offer.sickLeave ?? '').trim(),
    personalLeave: (offer.personalLeave ?? '').trim(),
    location: (offer.location ?? '').trim(),
    workArrangement: offer.workArrangement ?? '',
    officeAttendance: (offer.officeAttendance ?? '').trim(),
    schedule: (offer.schedule ?? '').trim(),
    overtime: (offer.overtime ?? '').trim(),
    careerGrowth: (offer.careerGrowth ?? '').trim(),
    cultureNotes: (offer.cultureNotes ?? '').trim()
  }));
}

