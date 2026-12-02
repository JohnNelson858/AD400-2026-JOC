// JOC-14: two independent records, held only in memory. No browser storage or API.
// JOC-30: extended with healthcare, retirementMatch, and separate vacation, sick, and personal leave fields.
// JOC-34: extended with work arrangement and career-growth details, kept as plain text (no scores or rankings).
export const OFFER_IDS = Object.freeze(['a', 'b']);
export const FIELD_NAMES = Object.freeze([
  'company',
  'role',
  'baseSalary',
  'bonusAmount',
  'bonusConditions',
  'equityType',
  'equityGrant',
  'equityVesting',
  'healthcare',
  'retirementMatch',
  'vacationLeave',
  'sickLeave',
  'personalLeave',
  'location',
  'workArrangement',
  'officeAttendance',
  'schedule',
  'overtime',
  'careerGrowth',
  'cultureNotes'
]);
// JOC-34: allowed work arrangement choices. An empty string means the user did not say.
export const WORK_ARRANGEMENTS = Object.freeze(['remote', 'hybrid', 'office']);
// Optional text fields with their max lengths. Shared by validateOffers and validateSampleDocument,
// and kept in sync with maxLength in data/offer-pair.schema.json.
export const OPTIONAL_TEXT_FIELDS = Object.freeze([
  ['bonusConditions', 'bonus conditions', 300],
  ['equityType', 'equity type', 100],
  ['equityGrant', 'equity grant details', 500],
  ['equityVesting', 'equity vesting notes', 500],
  ['healthcare', 'healthcare description', 200],
  ['retirementMatch', 'retirement match description', 200],
  ['vacationLeave', 'vacation leave', 100],
  ['sickLeave', 'sick leave', 100],
  ['personalLeave', 'personal leave', 100],
  ['location', 'location', 120],
  ['officeAttendance', 'office attendance', 100],
  ['schedule', 'schedule', 100],
  ['overtime', 'overtime', 150],
  ['careerGrowth', 'career growth', 300],
  ['cultureNotes', 'culture notes', 300]
].map(entry => Object.freeze(entry)));

export function createEmptyOffer(id) {
  return {
    id,
    company: '',
    role: '',
    baseSalary: '',
    bonusAmount: '',
    bonusConditions: '',
    equityType: '',
    equityGrant: '',
    equityVesting: '',
    currency: 'USD',
    salaryPeriod: 'year',
    healthcare: '',
    retirementMatch: '',
    vacationLeave: '',
    sickLeave: '',
    personalLeave: '',
    location: '',
    workArrangement: '',
    officeAttendance: '',
    schedule: '',
    overtime: '',
    careerGrowth: '',
    cultureNotes: ''
  };
}

export function createOfferStore() {
  let offers = OFFER_IDS.map(createEmptyOffer);
  return {
    getOffers: () => offers.map(offer => ({ ...offer })),
    updateOffer(id, field, value) {
      if (!OFFER_IDS.includes(id) || !FIELD_NAMES.includes(field)) throw new Error('Unknown offer or field.');
      if (typeof value !== 'string') throw new TypeError('Form values must be strings.');
      offers = offers.map(offer => offer.id === id ? { ...offer, [field]: value } : offer);
    },
    clear() { offers = OFFER_IDS.map(createEmptyOffer); }
  };
}

// JSON files contain fictional fixtures only. Disallow ambiguous or extra properties.
export function validateSampleDocument(document) {
  if (!document || document.schemaVersion !== 1 || !Array.isArray(document.offers) || document.offers.length !== 2) {
    throw new Error('Use schemaVersion 1 with exactly two offers.');
  }
  if (Object.keys(document).some(key => !['schemaVersion', 'offers'].includes(key))) throw new Error('Unexpected document property.');
  const allowed = [
    'bonusAmount',
    'bonusConditions',
    'equityType',
    'equityGrant',
    'equityVesting',
    'id',
    'company',
    'role',
    'baseSalary',
    'currency',
    'salaryPeriod',
    'healthcare',
    'retirementMatch',
    'vacationLeave',
    'sickLeave',
    'personalLeave',
    'location',
    'workArrangement',
    'officeAttendance',
    'schedule',
    'overtime',
    'careerGrowth',
    'cultureNotes'
  ];
  document.offers.forEach((offer, index) => {
    if (!offer || offer.id !== OFFER_IDS[index] || Object.keys(offer).some(key => !allowed.includes(key))) throw new Error('Offers must be ordered a, b and use the documented fields.');
    if (offer.currency !== 'USD' || offer.salaryPeriod !== 'year') throw new Error('Use annual USD salaries.');
    for (const field of ['company', 'role']) {
      if (typeof offer[field] !== 'string' || !offer[field].trim() || offer[field].length > 120) throw new Error(`${field} must contain 1–120 characters.`);
    }
    if (offer.bonusAmount !== undefined && (typeof offer.bonusAmount !== 'number' || !Number.isFinite(offer.bonusAmount) || offer.bonusAmount < 0 || offer.bonusAmount > Number.MAX_SAFE_INTEGER / 100 || Math.abs(offer.bonusAmount * 100 - Math.round(offer.bonusAmount * 100)) > 0.000001)) throw new Error('Bonus must be a finite nonnegative USD amount with at most two decimal places.');
    // Optional text fields may be left out, but when present they must be strings within the schema limit.
    for (const [field, , maxLen] of OPTIONAL_TEXT_FIELDS) {
      if (offer[field] === undefined) continue;
      if (typeof offer[field] !== 'string' || offer[field].length > maxLen) throw new Error(`${field} must be text of at most ${maxLen} characters.`);
    }
    if (offer.workArrangement !== undefined && offer.workArrangement !== '' && !WORK_ARRANGEMENTS.includes(offer.workArrangement)) throw new Error('workArrangement must be remote, hybrid, or office.');
    if (typeof offer.baseSalary !== 'number' || !Number.isFinite(offer.baseSalary) || offer.baseSalary < 0 || offer.baseSalary > Number.MAX_SAFE_INTEGER / 100 || Math.abs(offer.baseSalary * 100 - Math.round(offer.baseSalary * 100)) > 0.000001) throw new Error('Salary must be a finite nonnegative amount with at most two decimal places.');
  });
  return document;
}

