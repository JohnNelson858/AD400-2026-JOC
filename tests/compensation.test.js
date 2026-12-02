import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_NAMES, OFFER_IDS, createOfferStore, validateSampleDocument } from '../assets/js/model.js';

import { validateOffers, normalizeOffers } from '../assets/js/validation.js';
import { renderComparison } from '../assets/js/comparison.js';
import { readFile } from 'node:fs/promises';

class FakeElement {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.value = '';
    this.hidden = false;
    this.disabled = false;
    this.className = '';
    this.classList = {
      add: name => this.setClass(name, true),
      remove: name => this.setClass(name, false),
      contains: name => this.className.split(/\s+/).includes(name)
    };
  }
  setClass(name, enabled) {
    const classes = new Set(this.className.split(/\s+/).filter(Boolean));
    if (enabled) classes.add(name);
    else classes.delete(name);
    this.className = [...classes].join(' ');
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(type, handler) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(handler);
    this.listeners.set(type, listeners);
  }
  async dispatch(type, event = {}) {
    for (const handler of this.listeners.get(type) ?? []) await handler(event);
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  closest(selector) {
    if (selector === '.offer-card') return this.offerCard;
    return null;
  }
  focus() { globalThis.document.activeElement = this; }
  set textContent(value) {
    this.children = [];
    this._textContent = String(value);
  }
  get textContent() {
    return this._textContent ?? this.children.map(child => child.textContent).join('');
  }
}

function createControllerDocument() {
  const form = new FakeElement('form');
  const elements = new Map();
  const cards = new Map(OFFER_IDS.map(id => [id, new FakeElement('fieldset')]));
  for (const id of OFFER_IDS) {
    for (const field of FIELD_NAMES) {
      const input = new FakeElement(field === 'workArrangement' ? 'select' : 'input');
      input.id = `offer-${id}-${field}`;
      input.name = `${id}.${field}`;
      input.offerCard = cards.get(id);
      elements.set(input.id, input);
      const error = new FakeElement('p');
      error.id = `${input.id}-error`;
      error.hidden = true;
      elements.set(error.id, error);
    }
  }
  form.querySelectorAll = selector => selector === '.offer-card' ? [...cards.values()] : [];
  form.reset = () => {
    for (const id of OFFER_IDS) {
      for (const field of FIELD_NAMES) elements.get(`offer-${id}-${field}`).value = '';
    }
  };
  const selectors = new Map([
    ['#offer-form', form],
    ['#error-summary', new FakeElement('div')],
    ['#comparison', new FakeElement('section')],
    ['#comparison-content', new FakeElement('div')],
    ['#status-message', new FakeElement('p')],
    ['#load-examples', new FakeElement('button')],
    ['#reset-offers', new FakeElement('button')],
    ['#compare-button', new FakeElement('button')]
  ]);
  return {
    activeElement: null,
    selectors,
    elements,
    querySelector(selector) { return selectors.get(selector); },
    getElementById(id) { return elements.get(id); },
    createElement(tag) { return new FakeElement(tag); },
    dispatchEvent() {}
  };
}

const descendants = (element, predicate) => {
  if (predicate(element)) return element;
  for (const child of element.children) {
    const match = descendants(child, predicate);
    if (match) return match;
  }
  return undefined;
};
const input = (document, id, field) => document.getElementById(`offer-${id}-${field}`);
const comparisonValue = (content, label, offer) => {
  const table = descendants(content, element => element.tag === 'table');
  const body = table.children.find(element => element.tag === 'tbody');
  const row = body.children.find(candidate => candidate.children.some(cell => cell.tag === 'th' && cell.textContent === label));
  return row.children.find(cell => cell.tag === 'td' && cell.dataset.offer === offer).textContent;
};
const editButton = (content, id) => {
  const table = descendants(content, element => element.tag === 'table');
  const body = table.children.find(element => element.tag === 'tbody');
  const row = body.children.find(candidate => candidate.children.some(cell => cell.tag === 'th' && cell.textContent === 'Actions'));
  return row.children.find(cell => cell.dataset.offer === `Offer ${id.toUpperCase()}`).children[0];
};
const fillOffer = (document, id, values) => {
  for (const field of FIELD_NAMES) input(document, id, field).value = values[field] ?? '';
};
const submitForm = document => document.querySelector('#offer-form').dispatch('submit', { preventDefault() {} });
const changeForm = document => document.querySelector('#offer-form').dispatch('input');
const clickEdit = (document, id) => {
  const button = editButton(document.querySelector('#comparison-content'), id);
  return document.querySelector('#comparison-content').dispatch('click', {
    target: { closest: () => button }
  });
};

const validPair = () => ['a','b'].map((id,index) => ({id,company:`Company ${id}`,role:'Engineer',baseSalary:String(120000+index*15000)}));
const comparisonTable = container => descendants(container, e=>e.tag==='table');
const compensationValue = (container, label, offerId) => {
 const table=comparisonTable(container);
 const row=table.children.find(e=>e.tag==='tbody').children.find(row=>row.children.some(e=>e.tag==='th' && e.textContent===label));
 assert.ok(row, `Missing row: ${label}`);
 return row.children.find(e=>e.tag==='td' && e.dataset.offer===`Offer ${offerId.toUpperCase()}`).textContent;
};

test('bonus blanks, explicit zero, and decimals stay distinct through normalization', () => {
 const offers=validPair();
 offers[0].bonusAmount='  ';offers[1].bonusAmount='0';
 const normalized=normalizeOffers(offers);
 assert.equal(normalized[0].bonusAmount,null);assert.equal(normalized[1].bonusAmount,0);
 offers[0].bonusAmount=' 1250.50 ';assert.equal(normalizeOffers(offers)[0].bonusAmount,1250.5);
 assert.equal(offers[0].bonusAmount,' 1250.50 ');
});
for (const invalid of ['-1','abc','Infinity','1e3','1,000','12.345',true,100, '999999999999999999999999']) {
 test(`invalid supplied bonus ${JSON.stringify(invalid)} blocks comparison`, () => {
  const offers=validPair();offers[1].bonusAmount=invalid;
  const result=validateOffers(offers);assert.equal(result.valid,false);
  assert.ok(result.errors.some(e=>e.id==='b' && e.field==='bonusAmount'));
 });
}
test('compensation fields remain independent and clear with the store', () => {
 const store=createOfferStore();
 const values={bonusAmount:'0',bonusConditions:'Annual, not guaranteed',equityType:'Options',equityGrant:'20,000 options at $2.50',equityVesting:'Four years; 1-year cliff'};
 for(const [field,value] of Object.entries(values))store.updateOffer('a',field,value);
 for(const field of Object.keys(values)) assert.equal(store.getOffers()[1][field],'');
 const snapshot=store.getOffers();snapshot[0].equityGrant='Changed';assert.equal(store.getOffers()[0].equityGrant,values.equityGrant);
 store.clear();assert.ok(store.getOffers().every(o=>Object.keys(values).every(f=>o[f]==='')));
});
test('grant, conditions, and vesting preserve supplied text after outer trimming', () => {
 const offers=validPair();Object.assign(offers[0],{bonusConditions:' Annual; performance based ',equityType:' RSUs ',equityGrant:' 20,000 shares at employer terms ',equityVesting:' Year 1: 25%; years 2–4: monthly '});
 const normalized=normalizeOffers(offers)[0];
 for(const field of ['bonusConditions','equityType','equityGrant','equityVesting'])assert.equal(normalized[field],offers[0][field].trim());
});
test('fixtures support compensation, reject invalid numeric bonuses, and remain backwards compatible', async () => {
 const sample=JSON.parse(await readFile('data/example-offers.json','utf8'));
 assert.equal(validateSampleDocument(sample),sample);
 for(const value of [-1,null,'100',true,1.234,Infinity]){
  const bad=structuredClone(sample);bad.offers[0].bonusAmount=value;assert.throws(()=>validateSampleDocument(bad),/Bonus/);
 }
 for(const value of [0,10.25]){const good=structuredClone(sample);good.offers[0].bonusAmount=value;assert.doesNotThrow(()=>validateSampleDocument(good));}
 const old=structuredClone(sample);for(const offer of old.offers)for(const field of ['bonusAmount','bonusConditions','equityType','equityGrant','equityVesting'])delete offer[field];
 assert.doesNotThrow(()=>validateSampleDocument(old));
});
test('comparison separates literal compensation terms from unchanged base salary and missing from zero', () => {
 const previous=globalThis.document;globalThis.document=createControllerDocument();
 try {
  const offers=validPair();offers[0].bonusAmount='0';offers[0].equityGrant='<img src=x onerror=alert(1)> 20,000 options';offers[0].equityVesting='4 years, 1-year cliff';offers[1].bonusAmount='';
  const container=new FakeElement();renderComparison(normalizeOffers(offers),container);
  const a=container,b=container;
  assert.equal(compensationValue(a,'Bonus amount · USD, as offered','a'),'$0.00');
  assert.equal(compensationValue(b,'Bonus amount · USD, as offered','b'),'Not provided');
  assert.equal(compensationValue(a,'Supplied equity grant details','a'),offers[0].equityGrant);
  assert.equal(compensationValue(a,'Equity vesting notes','a'),offers[0].equityVesting);
  assert.equal(compensationValue(b,'Equity vesting notes','b'),'Not provided');
  assert.equal(compensationValue(a,'Annual base salary · USD / year','a'),'$120,000.00');
  assert.equal(compensationValue(b,'Annual base salary · USD / year','b'),'$135,000.00');
  assert.ok(!a.children.some(e=>/total compensation|annualized equity/i.test(e.textContent)));
 }finally{globalThis.document=previous;}
});
test('controller captures both compensation sets, preserves invalid input, and clears on reload', async () => {
 globalThis.document=createControllerDocument();let onPageShow;
 globalThis.window={addEventListener(type,fn){if(type==='pageshow')onPageShow=fn;}};
 globalThis.CustomEvent=class {constructor(type,options){this.type=type;this.detail=options.detail;}};
 try {
  await import('../assets/js/app.js?compensation-regression');const doc=globalThis.document;
  const offers=validPair();Object.assign(offers[0],{bonusAmount:'10000',bonusConditions:'Annual',equityType:'Options',equityGrant:'20,000 at $2.50',equityVesting:'4 years'});Object.assign(offers[1],{bonusAmount:'0',equityType:'None'});
  for(const offer of offers)fillOffer(doc,offer.id,offer);
  await changeForm(doc);await submitForm(doc);
  const a=doc.querySelector('#comparison-content'),b=a;
  assert.equal(compensationValue(a,'Bonus amount · USD, as offered','a'),'$10,000.00');assert.equal(compensationValue(b,'Bonus amount · USD, as offered','b'),'$0.00');
  input(doc,'a','bonusAmount').value='-1';await changeForm(doc);await submitForm(doc);
  assert.equal(doc.querySelector('#comparison').hidden,true);assert.equal(input(doc,'a','bonusAmount').value,'-1');assert.equal(input(doc,'a','bonusAmount').attributes.get('aria-invalid'),'true');
  assert.equal(input(doc,'b','bonusAmount').value,'0');
  input(doc,'a','bonusAmount').value='12000';await changeForm(doc);await submitForm(doc);
  assert.equal(compensationValue(a,'Bonus amount · USD, as offered','a'),'$12,000.00');
  onPageShow({persisted:true});assert.ok(OFFER_IDS.every(id=>FIELD_NAMES.every(f=>input(doc,id,f).value==='')));assert.equal(doc.querySelector('#comparison').hidden,true);
 }finally{delete globalThis.document;delete globalThis.window;delete globalThis.CustomEvent;}
});
