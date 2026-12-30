const assert = require('assert');
const fs = require('fs');
const path = require('path');

function loadRoadSnapModule() {
  const filePath = path.join(__dirname, '../../client/src/features/reports/services/roadSnap.service.js');
  const raw = fs.readFileSync(filePath, 'utf8');
  const sanitized =
    raw
      .replace('export const ROAD_TIER_META =', 'const ROAD_TIER_META =')
      .replace('export function classifyRoadTier', 'function classifyRoadTier')
      .replace('export function snapPointToSegment', 'function snapPointToSegment')
      .replace('export function extractRoadsFromOverpassElements', 'function extractRoadsFromOverpassElements')
      .replace('export async function fetchNearbyRoads', 'async function fetchNearbyRoads') +
    '\nmodule.exports = { ROAD_TIER_META, classifyRoadTier, snapPointToSegment, extractRoadsFromOverpassElements };';

  const mod = { exports: {} };
  new Function('module', 'exports', sanitized)(mod, mod.exports);
  return mod.exports;
}

async function run() {
  const { classifyRoadTier, snapPointToSegment, extractRoadsFromOverpassElements } = loadRoadSnapModule();

  // 1. Road Tier Classification (NH -> SH -> Municipal -> Gully)
  assert.strictEqual(classifyRoadTier({ highway: 'trunk', ref: 'NH-12', name: 'Belghoria Expressway' }), 'national_highway');
  assert.strictEqual(classifyRoadTier({ highway: 'primary', name: 'VIP Road' }), 'state_highway');
  assert.strictEqual(classifyRoadTier({ highway: 'secondary', name: 'Biswa Bangla Sarani' }), 'state_highway');
  assert.strictEqual(classifyRoadTier({ highway: 'tertiary', name: 'Keshtopur Main Road' }), 'municipal_road');
  assert.strictEqual(classifyRoadTier({ highway: 'residential', name: 'Prafulla Kanan Lane' }), 'local_gully');

  // 2. Point-to-Segment Geometry Snapping
  const snap = snapPointToSegment(22.59505, 88.4360, 22.5950, 88.4350, 22.5950, 88.4370);
  assert(snap.distanceMeters <= 10, `Expected <=10m offset from horizontal road segment, got ${snap.distanceMeters}m`);
  assert(Math.abs(snap.snappedLat - 22.5950) < 0.0001, 'Snapped latitude should project onto road latitude');

  // 3. Chauraha / Multi-road Intersection Extraction & Sorting
  const elements = [
    {
      type: 'way',
      id: 101,
      tags: { highway: 'primary', name: 'VIP Road' },
      geometry: [
        { lat: 22.5953, lon: 88.4350 },
        { lat: 22.5953, lon: 88.4370 }
      ]
    },
    {
      type: 'way',
      id: 102,
      tags: { highway: 'tertiary', name: 'Keshtopur Main Road' },
      geometry: [
        { lat: 22.5949, lon: 88.4360 },
        { lat: 22.5954, lon: 88.4360 }
      ]
    },
    {
      type: 'way',
      id: 103,
      tags: { highway: 'residential', name: 'Prafulla Kanan Bye Lane' },
      geometry: [
        { lat: 22.59515, lon: 88.4355 },
        { lat: 22.59515, lon: 88.4365 }
      ]
    }
  ];

  const roads = extractRoadsFromOverpassElements(elements, 22.5951, 88.43602);
  assert.strictEqual(roads.length, 3, 'Must detect all 3 crossing roads at chauraha');
  assert.strictEqual(roads[0].name, 'Keshtopur Main Road', 'Nearest road must be ranked first');
  assert.strictEqual(roads[0].roadTier, 'municipal_road');
  assert(roads.some((r) => r.name === 'VIP Road' && r.roadTier === 'state_highway'));
  assert(roads.some((r) => r.name === 'Prafulla Kanan Bye Lane' && r.roadTier === 'local_gully'));

  console.log('  ✔ Chauraha Road-Snapping & NH/SH/Gully Tier Classification tests passed');
}

module.exports = { run };
