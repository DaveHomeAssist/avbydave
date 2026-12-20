export const KEY = 'sbd.infrastructure.v1';
export const SCHEMA = 'system-by-dave.infrastructure.v1';
export const TYPES = {
  power: { title: 'Power', legacy: 'system-by-dave.power-plan.v1', field: 'circuits', label: 'circuit', status: ['planned','ready','issue'] },
  network: { title: 'Network', legacy: 'system-by-dave.network-plan.v1', field: 'devices', label: 'device', status: ['planned','online','issue'] },
  cable: { title: 'Cable', legacy: 'system-by-dave.cable-plan.v1', field: 'items', label: 'cable', status: ['planned','pulled','tested','issue'] }
};
export function blank(){ return {schema:SCHEMA, name:'Untitled infrastructure plan', records:[], legacySources:[]}; }
export function validPlan(value){
  if (!value || value.schema !== SCHEMA || typeof value.name !== 'string' || !Array.isArray(value.records) || !Array.isArray(value.legacySources)) throw new Error('Unsupported infrastructure document');
  if (value.records.length > 2000 || value.legacySources.length > 100) throw new Error('Document exceeds the supported size');
  for (const row of value.records) {
    if (!row || !TYPES[row.type] || typeof row.id !== 'string' || !row.id || typeof row.name !== 'string' || typeof row.status !== 'string' || !row.status.trim()) throw new Error('Invalid infrastructure record');
    for (const field of ['location','issue','capacity','draw','ip','vlan','source','destination']) if (row[field] !== undefined && typeof row[field] !== 'string') throw new Error(`Invalid ${field} field`);
    if (row.sourceRecord !== undefined && (!row.sourceRecord || typeof row.sourceRecord !== 'object' || Array.isArray(row.sourceRecord))) throw new Error('Invalid original record');
    if (row.pulled !== undefined && (!row.pulled || typeof row.pulled !== 'object' || !PULL_SOURCES[row.pulled.pack] || typeof row.pulled.id !== 'string' || !row.pulled.id || (row.pulled.removed !== undefined && row.pulled.removed !== true))) throw new Error('Invalid pulled record link');
  }
  return value;
}
export function legacyPreview(value){
  if (!value || typeof value !== 'object') throw new Error('Invalid JSON document');
  const entry = Object.entries(TYPES).find(([,type]) => value.schema === type.legacy);
  if (!entry) throw new Error('Unsupported legacy schema');
  const [kind,type] = entry;
  if (!Array.isArray(value[type.field]) || value[type.field].length > 500) throw new Error('Invalid legacy records');
  const records = value[type.field].map((sourceRecord,index) => {
    if (!sourceRecord || typeof sourceRecord !== 'object' || Array.isArray(sourceRecord)) throw new Error('Invalid legacy record');
    return {id:`${kind}-${crypto.randomUUID()}`, type:kind, name:String(sourceRecord[type.label] || `${type.title} ${index + 1}`), location:String(sourceRecord.location || sourceRecord.zone || sourceRecord.path || ''), status:String(sourceRecord.status || 'planned'), issue:String(sourceRecord.issue || (sourceRecord.status === 'issue' ? sourceRecord.notes || '' : '')), sourceRecord:structuredClone(sourceRecord)};
  });
  return {kind, records, original:structuredClone(value)};
}
export function mergeLegacy(plan,preview){
  validPlan(plan);
  return validPlan({...plan, records:[...plan.records,...preview.records], legacySources:[...plan.legacySources,preview.original]});
}
const value = (row, field) => String(row[field] ?? row.sourceRecord?.[field] ?? '').trim();
const vlanOf = row => value(row, 'vlan').toLowerCase().replace(/^vlan\s*/, '');
// Pass the whole record list to also check one record against the others (duplicate IPs).
export function issueFor(row, records = []){
  const capacity=Number(row.capacity ?? row.sourceRecord?.capacity); const draw=Number(row.draw ?? row.sourceRecord?.draw);
  if(row.type==='power' && capacity>0 && draw>capacity) return `Draw ${draw} A exceeds ${capacity} A capacity`;
  const typed = row.issue?.trim() || (row.status==='issue' ? 'Marked issue' : '');
  if (typed) return typed;
  if (row.pulled?.removed) return `Source removed from ${PULL_SOURCES[row.pulled.pack].title}`;
  if (row.type==='network' && value(row,'ip')) {
    const twin = records.find(other => other !== row && other.type==='network' && value(other,'ip') === value(row,'ip') && vlanOf(other) === vlanOf(row));
    if (twin) return `IP ${value(row,'ip')} duplicates ${twin.name || 'another device'}${vlanOf(row) ? ` on VLAN ${vlanOf(row)}` : ''}`;
  }
  if (row.type==='cable' && ['pulled','tested'].includes(row.status)) {
    const missing = ['source','destination'].filter(field => !value(row, field));
    if (missing.length) return `${row.status === 'tested' ? 'Tested' : 'Pulled'} cable has no ${missing.join(' or ')}`;
  }
  return '';
}
// A record is counted once: an issue outranks a ready status.
export function counts(records){ const issues = records.filter(row => issueFor(row, records)); return {total:records.length, issues:issues.length, ready:records.filter(row => ['ready','online','tested'].includes(row.status) && !issues.includes(row)).length}; }

// Rows pulled from the plans that already describe them. Each source is read only.
// A pulled row carries pulled:{pack,id}; a later pull refreshes only those rows.
export const PULL_SOURCES = {
  video: { title: 'Video', key: 'sbd.avVideo.v1', schema: 'system-by-dave.av-video.v1' },
  audio: { title: 'Audio', key: 'sbd.avAudio.v1', schema: 'system-by-dave.av-audio.v1' },
  lighting: { title: 'Lighting', key: 'sbd.avLighting.v1', schema: 'system-by-dave.av-lighting.v1' }
};
const words = value => typeof value === 'string' ? value.trim() : '';
const list = value => Array.isArray(value) ? value.filter(row => row && typeof row === 'object' && !Array.isArray(row)) : [];
function pullCandidates(pack, doc){
  if (pack === 'video') return list(doc.routes).filter(route => words(route.id) && (words(route.source) || words(route.destination))).map(route => {
    const ends = `${words(route.source) || 'Source needed'} → ${words(route.destination) || 'Destination needed'}`;
    return { id: route.id, type: 'cable', name: [words(route.route) || ends, words(route.connector)].filter(Boolean).join(' · '), source: words(route.source), destination: words(route.destination) };
  });
  if (pack === 'audio') {
    const names = new Map(list(doc.signalFlow?.devices).map(device => [device.id, words(device.name)]));
    const end = (id, port) => [names.get(id) || 'Unnamed device', words(port)].filter(Boolean).join(' ');
    return list(doc.signalFlow?.connections).filter(wire => words(wire.id)).map(wire => {
      const source = end(wire.source, wire.sourcePort), destination = end(wire.target, wire.targetPort);
      return { id: wire.id, type: 'cable', name: [words(wire.label) || `${source} → ${destination}`, wire.level === 'speaker' ? 'speaker level' : wire.level === 'line' ? 'line level' : ''].filter(Boolean).join(' · '), source, destination };
    });
  }
  const universes = new Map();
  for (const item of list(doc.items)) { const universe = words(String(item.universe ?? '')); if (universe) universes.set(universe, (universes.get(universe) || 0) + 1); }
  return [...universes].map(([universe, count]) => ({ id: `universe:${universe}`, type: 'network', name: `Lighting universe ${universe} · ${count} ${count === 1 ? 'fixture' : 'fixtures'}` }));
}
// sources: { video, audio, lighting } as raw saved strings (null when nothing is saved).
// Returns the next plan and what would change; the caller decides whether to apply it.
export function pullFromPlans(plan, sources){
  validPlan(plan);
  const summary = [], incoming = new Map();
  for (const [pack, spec] of Object.entries(PULL_SOURCES)) {
    const raw = sources?.[pack];
    if (raw == null) { summary.push({ pack, title: spec.title, state: 'none' }); continue; }
    let doc; try { doc = JSON.parse(raw); } catch { doc = null; }
    if (!doc || typeof doc !== 'object' || doc.schema !== spec.schema) { summary.push({ pack, title: spec.title, state: 'unreadable' }); continue; }
    incoming.set(pack, { rows: pullCandidates(pack, doc), entry: summary[summary.push({ pack, title: spec.title, state: 'read', added: 0, updated: 0, unchanged: 0, removed: 0 }) - 1] });
  }
  const seen = new Set();
  const records = plan.records.map(row => {
    const source = row.pulled && incoming.get(row.pulled.pack);
    if (!source) return row;
    const match = source.rows.find(candidate => candidate.id === row.pulled.id);
    if (!match) { if (row.pulled.removed) return row; source.entry.removed++; return { ...row, pulled: { ...row.pulled, removed: true } }; }
    seen.add(`${row.pulled.pack}:${match.id}`);
    const { id: _id, type: _type, ...fields } = match;
    const next = { ...row, ...fields, pulled: { pack: row.pulled.pack, id: row.pulled.id } };
    if (JSON.stringify(next) === JSON.stringify(row)) { source.entry.unchanged++; return row; }
    source.entry.updated++; return next;
  });
  for (const [pack, source] of incoming) for (const candidate of source.rows) {
    if (seen.has(`${pack}:${candidate.id}`)) continue;
    seen.add(`${pack}:${candidate.id}`);
    const { id, ...fields } = candidate;
    records.push({ id: `${candidate.type}-${crypto.randomUUID()}`, location: '', status: 'planned', issue: '', ...fields, pulled: { pack, id } });
    source.entry.added++;
  }
  const changes = summary.reduce((total, entry) => total + (entry.added || 0) + (entry.updated || 0) + (entry.removed || 0), 0);
  return { plan: changes ? validPlan({ ...plan, records }) : plan, summary, changes };
}
