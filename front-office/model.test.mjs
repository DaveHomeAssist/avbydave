import test from 'node:test';
import assert from 'node:assert/strict';
import { ADVANCE_SCHEMA, emptyDocument, parseDocument, parseShowAdvance, alreadyImportedAdvance, appendShowAdvance, validateDocument, addClient, addVenue, addJob, updateJob, isShowDate, editClient, editVenue, editJob, jobsFor, removeClient, removeVenue, removeJob } from './model.mjs';
const advance = () => ({ schema: ADVANCE_SCHEMA, meta: { showName: 'Synthetic show', client: 'Client A', venue: 'Venue B', showDate: '2026-10-08', advanceLead: 'Producer' }, items: [{ id: 'ask-1', section: 'power', ask: 'Confirm shore power', owner: 'Venue', due: 'Tomorrow', priority: 'high', status: 'requested', details: 'Synthetic fixture', notes: 'No real contact data' }] });
test('client and venue lead to a durable job with update history', () => { let doc = addClient(emptyDocument(), 'Acme', 'Alex', ''); doc = addVenue(doc, 'Hall', 'NY', ''); doc = addJob(doc, 'Annual show', doc.clients[0].id, doc.venues[0].id, 'Confirm date'); doc = updateJob(doc, doc.jobs[0].id, 'Advance', 'Walk room', 'Date confirmed', '2026-10-07T12:00:00Z'); assert.deepEqual(parseDocument(JSON.stringify(doc)), doc); assert.equal(doc.jobs[0].updates[0].body, 'Stage Inquiry → Advance · Next action: Walk room · Date confirmed'); });
test('invalid import cannot replace data or break references', () => { const doc = emptyDocument(); assert.throws(() => parseDocument('{bad')); assert.throws(() => validateDocument({ ...doc, version: 2 })); assert.throws(() => validateDocument({ ...doc, jobs: [{ id: 'one', name: 'Show', clientId: 'missing', venueId: 'missing', stage: 'Inquiry', nextAction: '', updates: [] }] })); assert.deepEqual(doc, emptyDocument()); });

test('blank names and record limit reject without mutating the original', () => { const original = emptyDocument(); assert.throws(() => addClient(original, '   ', '', ''), /required/); assert.throws(() => addVenue(original, '  ', '', ''), /required/); assert.deepEqual(original, emptyDocument()); const full = { ...original, clients: Array.from({ length: 500 }, (_, i) => ({ id: `client-${i}`, name: `Client ${i}`, contact: '', notes: '' })) }; const extra = addClient(full, 'Extra', '', ''); assert.throws(() => validateDocument(extra), /excessive/); assert.equal(full.clients.length, 500); assert.equal(full.clients.some(row => row.name === 'Extra'), false); });

test('saved and exported Show Advance preserve exact source and share semantic identity', () => {
  const fixture = advance();
  const saved = JSON.stringify({ ...fixture, savedAt: '2026-10-08T10:00:00Z', selectedId: 'ask-1', filters: { status: 'all' } });
  const exported = JSON.stringify({ exportedAt: '2026-10-08T11:00:00Z', items: fixture.items, meta: fixture.meta, schema: ADVANCE_SCHEMA });
  const parsed = parseShowAdvance(saved);
  assert.equal(parsed.raw, saved);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.statusCounts.requested, 1);
  assert.equal(parsed.signature, parseShowAdvance(exported).signature);
});

test('Show Advance import rejects ambiguous, malformed and overlarge source without modifying Front Office', () => {
  const original = emptyDocument();
  assert.throws(() => parseShowAdvance('{broken'), /could not be read/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), schema: 'future' })), /Unsupported/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ ...advance().items[0], id: 'same' }, { ...advance().items[0], id: 'same' }] })), /duplicate/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ ...advance().items[0], id: '  ' }] })), /Invalid/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ id: 'ask-1' }] })), /Invalid/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ ...advance().items[0], section: 'unknown' }] })), /Invalid/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ ...advance().items[0], priority: 'critical' }] })), /Invalid/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: [{ ...advance().items[0], notes: { nested: true } }] })), /Invalid/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), items: Array.from({ length: 301 }, (_, index) => ({ id: `ask-${index}` })) })), /Unsupported/);
  assert.throws(() => parseShowAdvance(JSON.stringify({ ...advance(), extra: 'x'.repeat(1_000_000) })), /larger than 1 MB/);
  assert.deepEqual(original, emptyDocument());
});

test('explicit new identity binding appends one unsaved Advance job and backups keep full source bytes', () => {
  const raw = JSON.stringify(advance());
  const source = parseShowAdvance(raw);
  const original = emptyDocument();
  const imported = appendShowAdvance(original, source, { clientId: '', clientName: 'Client A', venueId: '', venueName: 'Venue B', jobName: 'Synthetic show' }, '2026-10-08T12:00:00Z');
  assert.deepEqual(original, emptyDocument());
  assert.equal(imported.clients.length, 1);
  assert.equal(imported.venues.length, 1);
  assert.equal(imported.jobs.length, 1);
  assert.equal(imported.jobs[0].stage, 'Advance');
  assert.equal(imported.jobs[0].nextAction, '');
  assert.equal(imported.jobs[0].sourceAdvance.raw, raw);
  assert.equal(alreadyImportedAdvance(imported, parseShowAdvance(JSON.stringify({ ...advance(), exportedAt: 'later' }))), true);
  assert.deepEqual(parseDocument(JSON.stringify(imported)), imported);
  assert.equal(updateJob(imported, imported.jobs[0].id, 'Show', '', '', '2026-10-09T12:00:00Z').jobs[0].sourceAdvance.raw, raw);
  assert.throws(() => appendShowAdvance(imported, source, { clientId: imported.clients[0].id, venueId: imported.venues[0].id, jobName: 'Repeat' }), /already copied/);
});

test('existing identity binding is explicit; changed source becomes a separate copy', () => {
  let doc = addClient(emptyDocument(), 'Existing client', '', '');
  doc = addVenue(doc, 'Existing venue', '', '');
  const original = JSON.stringify(doc);
  const source = parseShowAdvance(JSON.stringify(advance()));
  const binding = { clientId: doc.clients[0].id, venueId: doc.venues[0].id, jobName: 'Advance copy' };
  const first = appendShowAdvance(doc, source, binding);
  assert.equal(first.clients.length, 1);
  assert.equal(first.venues.length, 1);
  assert.equal(first.jobs[0].clientId, binding.clientId);
  assert.equal(JSON.stringify(doc), original);
  assert.throws(() => appendShowAdvance(doc, source, { ...binding, clientId: 'missing' }), /existing client/);
  assert.throws(() => appendShowAdvance(doc, source, { ...binding, venueId: 'missing' }), /existing venue/);
  const changed = advance(); changed.items[0].status = 'confirmed';
  assert.equal(alreadyImportedAdvance(first, parseShowAdvance(JSON.stringify(changed))), false);
  assert.equal(appendShowAdvance(first, parseShowAdvance(JSON.stringify(changed)), binding).jobs.length, 2);
});

test('blank source identities need deliberate names and invalid provenance backup is rejected', () => {
  const sourceData = advance(); sourceData.meta.client = ''; sourceData.meta.venue = '';
  const source = parseShowAdvance(JSON.stringify(sourceData));
  assert.throws(() => appendShowAdvance(emptyDocument(), source, { clientId: '', clientName: '', venueId: '', venueName: '', jobName: 'Show' }), /Client name is required/);
  const imported = appendShowAdvance(emptyDocument(), source, { clientId: '', clientName: 'Chosen client', venueId: '', venueName: 'Chosen venue', jobName: 'Show' });
  imported.jobs[0].sourceAdvance.raw = '{bad';
  assert.throws(() => parseDocument(JSON.stringify(imported)), /could not be read/);
});

test('stage and next-action changes write a dated history entry even with an empty note', () => {
  let doc = addClient(emptyDocument(), 'Client A', '', ''); doc = addVenue(doc, 'Room B', '', ''); doc = addJob(doc, 'General session', doc.clients[0].id, doc.venues[0].id, '');
  const id = doc.jobs[0].id;
  doc = updateJob(doc, id, 'Confirmed', '', '', '2026-12-14T12:00:00Z');
  doc = updateJob(doc, id, 'Show', 'Hold recording', '', '2026-12-15T12:00:00Z');
  const job = validateDocument(doc).jobs[0];
  assert.deepEqual(job.updates.map(update => [update.date, update.body]), [['2026-12-15T12:00:00Z', 'Stage Confirmed → Show · Next action: Hold recording'], ['2026-12-14T12:00:00Z', 'Stage Inquiry → Confirmed']]);
  assert.equal(updateJob(doc, id, 'Show', 'Hold recording', '  ', '2026-12-15T13:00:00Z').jobs[0].updates.length, 2);
  assert.equal(updateJob(doc, id, 'Show', 'Hold recording', 'Client called', '2026-12-15T13:00:00Z').jobs[0].updates[0].body, 'Client called');
});

const linked = () => {
  let doc = addClient(emptyDocument(), 'Acme', 'Alex', 'Net 30'); doc = addClient(doc, 'Beta', '', '');
  doc = addVenue(doc, 'Hall', 'NY', ''); doc = addVenue(doc, 'Annex', '', '');
  doc = addJob(doc, 'Gala', doc.clients[0].id, doc.venues[0].id, 'Confirm date', '2027-02-28');
  return addJob(doc, 'Summit', doc.clients[1].id, doc.venues[0].id, '');
};
const sizeOf = doc => [doc.clients.length, doc.venues.length, doc.jobs.length];

test('files written before show dates still open byte for byte, and a job without a date stays without one', () => {
  const old = { version: 1, clients: [{ id: 'c', name: 'Old client', contact: '', notes: '' }], venues: [{ id: 'v', name: 'Old venue', location: '', notes: '' }], jobs: [{ id: 'j', name: 'Old job', clientId: 'c', venueId: 'v', stage: 'Show', nextAction: '', updates: [] }] };
  assert.equal(JSON.stringify(parseDocument(JSON.stringify(old))), JSON.stringify(old));
  assert.equal('date' in editJob(old, 'j', 'Old job', 'c', 'v', '', '2026-12-29T12:00:00Z').jobs[0], false);
});

test('show dates are real calendar dates', () => {
  assert.equal(isShowDate('2028-02-29'), true);
  for (const bad of ['2027-02-29', '2027-13-01', '27-1-1', 'Friday', '', null]) assert.equal(isShowDate(bad), false);
  const doc = linked();
  assert.equal(doc.jobs[0].date, '2027-02-28');
  assert.throws(() => addJob(doc, 'Bad', doc.clients[0].id, doc.venues[0].id, '', '2027-02-30'), /calendar date/);
  assert.throws(() => validateDocument({ ...doc, jobs: [{ ...doc.jobs[0], date: '2027-02-30' }] }));
});

test('editing a client or venue changes that record only and keeps its links and extra fields', () => {
  const doc = linked(); doc.clients[0].custom = 'kept'; const before = JSON.stringify(doc);
  const next = editVenue(editClient(doc, doc.clients[0].id, ' Acme Inc ', 'Sam', ''), doc.venues[0].id, 'Main Hall', 'Boston', 'Dock at rear');
  assert.equal(JSON.stringify(doc), before);
  assert.deepEqual(next.clients[0], { id: doc.clients[0].id, name: 'Acme Inc', contact: 'Sam', notes: '', custom: 'kept' });
  assert.deepEqual(next.clients[1], doc.clients[1]); assert.deepEqual(next.jobs, doc.jobs);
  assert.equal(next.venues[0].location, 'Boston'); assert.equal(next.venues[0].notes, 'Dock at rear');
  assert.throws(() => editClient(doc, doc.clients[0].id, ' ', '', ''), /required/);
});

test('editing a job records what changed, and an unchanged job records nothing', () => {
  const doc = linked(), [job] = doc.jobs, at = '2026-12-29T12:00:00Z';
  const next = validateDocument(editJob(doc, job.id, 'Winter Gala', doc.clients[1].id, doc.venues[1].id, '2027-03-01', at));
  assert.deepEqual([next.jobs[0].name, next.jobs[0].date, next.jobs[0].stage, next.jobs[0].nextAction], ['Winter Gala', '2027-03-01', 'Inquiry', 'Confirm date']);
  assert.equal(next.jobs[0].updates[0].body, 'Renamed from Gala · Client: Beta · Venue: Annex · Show date: 2027-03-01');
  assert.equal(next.jobs[0].updates[0].date, at);
  assert.equal(editJob(next, job.id, 'Winter Gala', doc.clients[1].id, doc.venues[1].id, '', at).jobs[0].updates[0].body, 'Show date cleared');
  assert.deepEqual(editJob(doc, job.id, job.name, job.clientId, job.venueId, job.date, at), doc);
  const long = editJob(doc, job.id, 'n'.repeat(500), job.clientId, job.venueId, job.date, at);
  assert.doesNotThrow(() => validateDocument(editJob(long, job.id, 'Short', job.clientId, job.venueId, job.date, at)));
});

test('removing a linked client or venue keeps the jobs, and removing a job keeps its client and venue', () => {
  const doc = linked(), before = JSON.stringify(doc);
  assert.deepEqual(jobsFor(doc, 'venue', doc.venues[0].id).map(job => job.name), ['Gala', 'Summit']);
  assert.deepEqual(jobsFor(doc, 'client', doc.clients[0].id).map(job => job.name), ['Gala']);
  const noVenue = validateDocument(removeVenue(doc, doc.venues[0].id));
  assert.deepEqual(sizeOf(noVenue), [2, 1, 2]); assert.deepEqual(noVenue.jobs.map(job => job.venueId), ['', '']);
  const noClient = parseDocument(JSON.stringify(removeClient(doc, doc.clients[0].id)));
  assert.deepEqual(noClient.jobs.map(job => job.clientId), ['', doc.clients[1].id]);
  assert.deepEqual(sizeOf(validateDocument(removeJob(doc, doc.jobs[0].id))), [2, 2, 1]);
  assert.equal(JSON.stringify(doc), before);
  assert.throws(() => addJob(doc, 'Unlinked', '', '', ''), /Choose a client and a venue/);
});

test('an imported advance brings its show date only when it is a real date', () => {
  const binding = { clientId: '', clientName: 'A', venueId: '', venueName: 'B', jobName: 'Show' };
  assert.equal(appendShowAdvance(emptyDocument(), parseShowAdvance(JSON.stringify(advance())), binding).jobs[0].date, '2026-10-08');
  const loose = advance(); loose.meta.showDate = 'Oct 8 to 10';
  assert.equal('date' in appendShowAdvance(emptyDocument(), parseShowAdvance(JSON.stringify(loose)), binding).jobs[0], false);
});
