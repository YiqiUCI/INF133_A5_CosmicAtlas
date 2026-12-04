import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { heliocentricPosition, parseOrbit } from './celestrak.mjs';
import { horizonsSource, horizonsUrl, parseHorizonsPosition } from './horizons.mjs';

const snapshotFile = new URL('../src/ephemeris.json', import.meta.url);
const catalogFile = new URL('../src/spacecraft.json', import.meta.url);
const horizonsFile = new URL('../src/horizons-objects.json', import.meta.url);
const miriadeUrl = 'https://ssp.imcce.fr/webservices/miriade/api/ephemcc.php';
const celestrakUrl = 'https://celestrak.org/NORAD/elements/gp.php';
const sources = {
  solarSystem: { name: 'IMCCE Miriade', url: 'https://ssp.imcce.fr/webservices/miriade/api/ephemcc/' },
  spacecraft: { name: 'CelesTrak', url: celestrakUrl },
};
const targets = {
  mercury: 'p:Mercury', venus: 'p:Venus', earth: 'p:Earth', moon: 's:Moon',
  mars: 'p:Mars', uranus: 'p:Uranus', neptune: 'p:Neptune',
};
const parentPlanets = {
  jupiter: { name: 'Jupiter', horizonsTarget: '599' },
  saturn: { name: 'Saturn', horizonsTarget: '699' },
};
function readEpoch(input) {
  if (!input) return null;
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(input)) {
    throw new Error('Use YYYY-MM-DD or an ISO time ending in Z for UTC.');
  }
  const epoch = new Date(input);
  if (!Number.isFinite(epoch.getTime()) || epoch.toISOString().slice(0, 10) !== input.slice(0, 10)) {
    throw new Error('Choose a valid UTC date.');
  }
  return epoch;
}

async function getResponse(url, provider) {
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'CosmicAtlas/0.1 (+https://github.com/YiqiUCI/INF133_A5_CosmicAtlas)' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response;
  } catch (error) {
    throw new Error(provider + ': ' + (error.cause?.code ?? error.message));
  }
}

async function getSpacecraftOrbits(catalog) {
  const orbits = {};
  for (const [id, { noradId, name }] of Object.entries(catalog)) {
    const url = new URL(celestrakUrl);
    url.search = new URLSearchParams({ CATNR: String(noradId), FORMAT: 'TLE' }).toString();
    const response = await getResponse(url, 'CelesTrak (' + name + ')');
    orbits[id] = parseOrbit(await response.text(), noradId);
  }
  return orbits;
}

function getAxis(row, axis) {
  const value = row.get(axis) ?? row.get('p' + axis);
  return typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
}

async function getPosition(target, epoch) {
  const url = new URL(miriadeUrl);
  const params = {
    '-name': target, '-ep': epoch.toISOString().slice(0, -1), '-nbd': '1',
    '-observer': '@sun', '-tscale': 'UTC', '-teph': '4', '-tcoor': '2',
    '-rplane': '1', '-mime': 'json', '-output': '--iso', '-from': 'CosmicAtlas',
  };
  url.search = new URLSearchParams(params).toString();
  const response = await getResponse(url, 'IMCCE Miriade (' + target + ')');
  const payload = await response.json();
  if (!Array.isArray(payload.data) || payload.data.length !== 1 || !payload.data[0]) {
    throw new Error('IMCCE Miriade (' + target + '): expected a single position row.');
  }
  const row = new Map(Object.entries(payload.data[0]).map(([key, value]) => [key.trim().toLowerCase(), value]));
  const date = row.get('date');
  const dateMs = typeof date === 'string' ? Date.parse(date.endsWith('Z') ? date : date + 'Z') : NaN;
  const x = getAxis(row, 'x'), y = getAxis(row, 'y'), z = getAxis(row, 'z');
  if (![x, y, z, dateMs].every(Number.isFinite) || Math.abs(dateMs - epoch.getTime()) > 1_000) {
    throw new Error('IMCCE Miriade (' + target + '): invalid X, Y, Z or unexpected timestamp.');
  }
  return { x, y, z };
}

function roundPosition({ x, y, z }) {
  return { x: Number(x.toFixed(10)), y: Number(y.toFixed(10)), z: Number(z.toFixed(10)) };
}

async function refresh() {
  const requested = readEpoch(process.argv[2]);
  const catalog = JSON.parse(await readFile(catalogFile, 'utf8'));
  const horizonsTargets = { ...parentPlanets, ...JSON.parse(await readFile(horizonsFile, 'utf8')) };
  const orbits = await getSpacecraftOrbits(catalog);
  const epoch = requested ?? new Date(orbits.iss.data.epoch);
  const coordinates = { sun: { x: 0, y: 0, z: 0 } };
  for (const [id, target] of Object.entries(targets)) {
    coordinates[id] = await getPosition(target, epoch);
  }
  // Get the planet centers and their moons from the same reference solution.
  for (const [id, { horizonsTarget, name }] of Object.entries(horizonsTargets)) {
    const response = await getResponse(horizonsUrl(horizonsTarget, epoch), 'NASA JPL Horizons (' + name + ')');
    coordinates[id] = parseHorizonsPosition(await response.json(), name, epoch);
  }
  for (const [id, orbit] of Object.entries(orbits)) {
    coordinates[id] = heliocentricPosition(orbit, epoch, coordinates.earth);
  }
  const snapshot = {
    epoch: epoch.toISOString(),
    sources: { ...sources, horizons: { ...horizonsSource, objects: Object.keys(horizonsTargets) } },
    coordinates: Object.fromEntries(Object.entries(coordinates).map(([id, p]) => [id, roundPosition(p)])),
    orbits: Object.fromEntries(Object.entries(orbits).map(([id, orbit]) => [id, orbit.data])),
  };
  const staging = new URL('ephemeris.' + process.pid + '.tmp', snapshotFile);
  try {
    await writeFile(staging, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
    await rename(staging, snapshotFile);
  } finally {
    await rm(staging, { force: true });
  }
  console.log('Updated positions from IMCCE Miriade, NASA JPL Horizons and CelesTrak for ' + snapshot.epoch + '.');
}

try {
  await refresh();
} catch (error) {
  console.error('Could not refresh the ephemeris. ' + error.message + ' The existing snapshot is still available.');
  process.exitCode = 1;
}
