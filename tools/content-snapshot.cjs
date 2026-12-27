#!/usr/bin/env node
'use strict';
/* كل دروس الموقع في ملف واحد، لاستيرادها إلى قاعدة البيانات (php artisan content:import).
   Run: node tools/content-snapshot.cjs <out.ndjson.gz>   (write it outside the repository: it is made from the site's files)

   - Source: the site's own files, loaded exactly as tools/review-registry.cjs loads them
     (same lesson keys, same enumeration, same review hash).
   - Format: gzip of one JSON object per line, no timestamps, so the same files give the same bytes:
       {"t":"head","schema":"bustan-content/1","subjects":32,"units":…,"lessons":1964}
       {"t":"subject","key":"g4-math",…,"data":"<JSON text>"}      the subject's root objects; lessons and units are references
       {"t":"unit","subject":"g4-math","id":"U4",…,"data":"<JSON text>"}  the unit's own fields; its lessons are references
       {"t":"lesson","key":"g4-math/U4L1",…,"payload":"<JSON text>","attached":"<JSON text>"|null,"hash":"…","review":"sha256:…"}
       {"t":"end","sha256":"…"}   of every byte before this line
   - payload is the lesson in its native shape, as text: key order is kept, nothing is renamed.
     References: {"$unit":id}, {"$lesson":local id} or {"$lesson":local id,"part":name of a payload field}.
     rebuild() puts everything back; tests/content-snapshot.cjs proves it equals the site for every subject.
   - attached: the question bank, English tasks, lab items, figures and pages that belong to the lesson.
     Generators are code: they are listed by name ({"$fn":true}) and stay in the site's files.
   - What the pages make up themselves is not in here: the «تمارين عامة» lessons of grade 8 math have no text of
     their own (review.js builds them from the other lessons). */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const R = require('./review-registry.cjs');

const ROOT = path.resolve(__dirname, '..');
const SCHEMA = 'bustan-content/1';
const ROOTS = { G1_COURSE: ['G1_COURSE'], G3: ['G3'], CURR: ['CURR', 'CONTENT'], ENC: ['ENC', 'EN_CONTENT'], UNITS: ['UNITS'] };
// Payloads that review-registry.cjs wraps: each field is an object of its own on the site.
const PARTS = { CURR: ['item', 'content'], ENC: ['unit', 'content'], UNITS: ['section', 'listen'] };
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const isObj = v => v !== null && typeof v === 'object';

/** JSON text of v. Throws on anything JSON would silently lose. Objects in refs become references. */
function text(v, where, refs, functions) {
  const seen = [];
  const plain = (x, p, top) => {
    if (typeof x === 'function' && functions) return { $fn: true };
    if (!isObj(x)) {
      if (typeof x === 'function' || typeof x === 'symbol' || typeof x === 'bigint' || (typeof x === 'number' && (!isFinite(x) || Object.is(x, -0)))) throw new Error(where + p + ': a ' + typeof x + ' cannot be stored');
      return x;
    }
    if (!top && refs && refs.has(x)) return refs.get(x);
    if (seen.includes(x)) throw new Error(where + p + ': refers to itself');
    const tag = Object.prototype.toString.call(x);
    if (tag !== '[object Object]' && tag !== '[object Array]') throw new Error(where + p + ': a ' + tag + ' cannot be stored');
    seen.push(x);
    let out;
    if (Array.isArray(x)) {
      if (Object.keys(x).length !== x.length) throw new Error(where + p + ': a list with holes or named fields cannot be stored');
      out = x.map((y, i) => { if (y === undefined) throw new Error(where + p + '[' + i + ']: undefined in a list'); return plain(y, p + '[' + i + ']'); });
    } else {
      out = {};
      for (const k of Object.keys(x)) {
        if (/^\$(unit|lesson|fn)$/.test(k)) throw new Error(where + p + ': the name ' + k + ' is reserved');
        if (x[k] !== undefined) out[k] = plain(x[k], p + '.' + k);
      }
    }
    seen.pop();
    return out;
  };
  return JSON.stringify(plain(v, '', true));
}

function unitObjects(g, shape) {
  if (shape === 'G1_COURSE') return g.G1_COURSE.units || [];
  if (shape === 'G3') return g.G3.units || [];
  if (shape === 'CURR') return g.CURR.semesters.flatMap(s => s.units);
  if (shape === 'UNITS') return g.UNITS;
  return []; // ENC: the unit is the lesson
}

// Grade 3 English adds a listen button to its text while it loads, if the audio list is there: load it too, as the page does.
const AUDIO_FILE = /^audio[\w-]*\.js$/;

/** audio:false loads what review-registry.cjs loads, for its hash. */
function load(root, e, audio = true) {
  const files = R.dataFiles(root, e.dir), attach = R.attachFiles(root, e.dir);
  const order = R.localScripts(root, e.dir).filter((f, i, all) => all.indexOf(f) === i && (files.includes(f) || attach.includes(f) || (audio && AUDIO_FILE.test(f))));
  const { g, errors } = R.loadSubject(root, e.dir, order);
  if (errors.length) throw new Error(e.dir + ': ' + errors.join('; '));
  const { shape, items } = R.enumerate(g);
  if (!ROOTS[shape] || !items.length) throw new Error(e.dir + ': no lessons found (shape ' + shape + ')');
  return { g, shape, items };
}
const rootsOf = (g, shape) => Object.fromEntries(ROOTS[shape].filter(k => g[k] !== undefined).map(k => [k, g[k]]));

const review = ({ it, att }) => R.hashOf(Object.keys(att).length ? { lesson: it.payload, attached: att } : it.payload);

function build(root = ROOT) {
  const subjects = [], units = [], lessons = [], keys = new Set();
  const entries = R.catalog(root).sort((a, b) => a.grade - b.grade || (a.subject < b.subject ? -1 : 1));
  for (const e of entries) {
    const key = 'g' + e.grade + '-' + e.subject, { g, shape, items } = load(root, e), plain = load(root, e, false);
    const reviewOf = new Map(plain.items.map(it => [String(it.id), { it, att: R.attachments(plain.g, shape, it) }]));
    const refs = new Map(), wrapped = new Set();
    for (const it of items) {
      const id = String(it.id), p = it.payload;
      const parts = PARTS[shape] && Object.keys(p).length <= 2 && Object.keys(p).every(k => PARTS[shape].includes(k)) ? Object.keys(p) : null;
      if (parts) { wrapped.add(id); for (const k of parts) if (isObj(p[k])) { if (refs.has(p[k])) throw new Error(key + '/' + id + ': shares an object with another lesson'); refs.set(p[k], { $lesson: id, part: k }); } }
      else { if (refs.has(p)) throw new Error(key + '/' + id + ': shares an object with another lesson'); refs.set(p, { $lesson: id }); }
    }
    const own = unitObjects(g, shape), unitRefs = new Map(refs), order = new Map();
    for (const u of own) { if (order.has(String(u.id))) throw new Error(key + ': unit ' + u.id + ' twice'); order.set(String(u.id), u); unitRefs.set(u, { $unit: String(u.id) }); }
    subjects.push({ t: 'subject', key, grade: e.grade, subject: e.subject, shape, sort: subjects.length, data: text(rootsOf(g, shape), key, unitRefs) });
    // Unit titles and parts as the registry shows them.
    const label = new Map(); for (const it of items) if (it.unit && !label.has(String(it.unit.id))) label.set(String(it.unit.id), it.unit);
    let sort = 0;
    for (const id of new Set([...order.keys(), ...label.keys()])) {
      const l = label.get(id) || { title: order.get(id).title || order.get(id).t || '', part: null };
      units.push({ t: 'unit', subject: key, id, title: String(l.title || '').replace(/\s+/g, ' ').trim(), part: l.part == null ? null : String(l.part), sort: sort++, data: order.has(id) ? text(order.get(id), key + ' unit ' + id, refs) : null });
    }
    sort = 0;
    for (const it of items) {
      const id = String(it.id), k = key + '/' + id, low = k.normalize('NFC').toLowerCase();
      if (keys.has(low)) throw new Error('two lessons with the key ' + k);
      if (k.length > 120) throw new Error(k + ': key too long');
      keys.add(low);
      const att = R.attachments(g, shape, it), names = Object.keys(att).sort();
      const payload = text(it.payload, k), attached = names.length ? text(Object.fromEntries(names.map(n => [n, att[n]])), k + ' attached', null, true) : null;
      lessons.push({ t: 'lesson', key: k, subject: key, unit: it.unit ? String(it.unit.id) : null, id, kind: it.kind, title: String(it.title || '').replace(/\s+/g, ' ').trim(),
        page: it.page == null ? null : String(it.page), sort: sort++, payload, attached, hash: sha(payload + '\n' + (attached || '')), review: review(reviewOf.get(id)) });
    }
  }
  return { subjects, units, lessons };
}

function serialize(s) {
  const lines = [{ t: 'head', schema: SCHEMA, subjects: s.subjects.length, units: s.units.length, lessons: s.lessons.length }, ...s.subjects, ...s.units, ...s.lessons];
  const body = lines.map(l => JSON.stringify(l) + '\n').join('');
  return body + JSON.stringify({ t: 'end', sha256: sha(body) }) + '\n';
}

/** The subject's root objects ({UNITS:…}, {G3:…}, …) put back together from its stored rows. */
function rebuild(subject, units, lessons) {
  const U = new Map(units.filter(u => u.subject === subject.key).map(u => [u.id, u])), L = new Map(lessons.filter(l => l.subject === subject.key).map(l => [l.id, JSON.parse(l.payload)]));
  const fill = v => {
    if (!isObj(v)) return v;
    if (Array.isArray(v)) return v.map(fill);
    if ('$unit' in v) return fill(JSON.parse(U.get(v.$unit).data));
    if ('$lesson' in v) { const p = L.get(v.$lesson); return 'part' in v ? p[v.part] : p; }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
  };
  return fill(JSON.parse(subject.data));
}

module.exports = { build, serialize, rebuild, load, rootsOf, text, SCHEMA };

if (require.main === module) {
  if (!process.argv[2]) { console.error('usage: node tools/content-snapshot.cjs <out.ndjson.gz>'); process.exit(2); }
  const out = path.resolve(process.argv[2]), s = build(), body = serialize(s);
  // A gzip header may carry the platform: fix it, so every machine writes the same file.
  const gz = zlib.gzipSync(Buffer.from(body, 'utf8'), { level: 9 }); gz[9] = 255;
  fs.writeFileSync(out, gz);
  console.log('content-snapshot: ' + s.lessons.length + ' lessons, ' + s.units.length + ' units, ' + s.subjects.length + ' subjects -> ' + out + ' (' + Math.round(gz.length / 1024) + ' KB)');
  console.log('sha256 ' + JSON.parse(body.trimEnd().split('\n').pop()).sha256);
}
