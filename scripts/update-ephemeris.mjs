import { rename, rm, writeFile } from 'node:fs/promises';
import { MakeTime, RotateVector, Rotation_EQD_EQJ, SiderealTime, Vector } from 'astronomy-engine';
import satellite from 'satellite.js';

const snapshotFile = new URL('../src/ephemeris.json', import.meta.url);
const miriadeUrl = 'https://ssp.imcce.fr/webservices/miriade/api/ephemcc.php';
const issUrl = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE';
const sources = {
  solarSystem: { name: 'IMCCE Miriade', url: 'https://ssp.imcce.fr/webservices/miriade/api/ephemcc/' },
  iss: { name: 'CelesTrak', url: issUrl },
};
const targets = {
  venus: 'p:Venus', earth: 'p:Earth', moon: 's:Moon',
  mars: 'p:Mars', jupiter: 'p:Jupiter', saturn: 'p:Saturn',
};
const millisecondsPerDay = 86_400_000;
const unixJulianDate = 2_440_587.5;
const kilometersPerAU = 149_597_870.7;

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

function isValidTleLine(line, number) {
  if (line?.length !== 69 || !line.startsWith(number + ' 25544')) return false;
  let sum = 0;
  for (const character of line.slice(0, -1)) {
    if (character === '-') sum += 1;
    else if (character >= '0' && character <= '9') sum += Number(character);
  }
  return /^\d$/.test(line[68]) && sum % 10 === Number(line[68]);
}

async function getIssOrbit() {
  const response = await getResponse(issUrl, 'CelesTrak');
  const lines = (await response.text()).split(/\r?\n/).map(line => line.trimEnd());
  const first = lines.find(line => line.startsWith('1 25544'));
  const second = lines.find(line => line.startsWith('2 25544'));
  if (!isValidTleLine(first, 1) || !isValidTleLine(second, 2)) {
    throw new Error('CelesTrak: expected a valid ISS (25544) TLE.');
  }
  const record = satellite.twoline2satrec(first, second);
  if (record.error !== 0 || !Number.isFinite(record.jdsatepoch)) {
    throw new Error('CelesTrak: could not initialize the ISS orbit.');
  }
  return record;
}

function getIssOffset(record, epoch) {
  const minutes = (epoch.getTime() / millisecondsPerDay + unixJulianDate - record.jdsatepoch) * 1_440;
  // This public feed supplies the latest orbit only. Keep estimates close to its epoch.
  if (Math.abs(minutes) > 2 * 1_440) {
    throw new Error('Choose a timestamp within two days of the CelesTrak ISS orbit epoch.');
  }
  const state = satellite.sgp4(record, minutes);
  const position = state?.position;
  if (record.error !== 0 || !position || ![position.x, position.y, position.z].every(Number.isFinite)) {
    throw new Error('Could not estimate the ISS position for this date.');
  }

  const time = MakeTime(epoch);
  // SGP4 returns the TEME frame. Rotate by GAST - GMST to get true equator/equinox of date.
  const angle = SiderealTime(time) * Math.PI / 12 - satellite.gstime(epoch);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const ofDate = new Vector(
    (position.x * cos - position.y * sin) / kilometersPerAU,
    (position.x * sin + position.y * cos) / kilometersPerAU,
    position.z / kilometersPerAU,
    time,
  );
  return RotateVector(Rotation_EQD_EQJ(time), ofDate);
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
  const orbit = await getIssOrbit();
  const epoch = requested ?? new Date(Math.round((orbit.jdsatepoch - unixJulianDate) * millisecondsPerDay));
  const offset = getIssOffset(orbit, epoch);
  const coordinates = { sun: { x: 0, y: 0, z: 0 } };
  for (const [id, target] of Object.entries(targets)) {
    coordinates[id] = await getPosition(target, epoch);
  }
  const earth = coordinates.earth;
  coordinates.iss = { x: earth.x + offset.x, y: earth.y + offset.y, z: earth.z + offset.z };
  const snapshot = {
    epoch: epoch.toISOString(),
    sources,
    coordinates: Object.fromEntries(Object.entries(coordinates).map(([id, p]) => [id, roundPosition(p)])),
  };
  const staging = new URL('ephemeris.' + process.pid + '.tmp', snapshotFile);
  try {
    await writeFile(staging, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
    await rename(staging, snapshotFile);
  } finally {
    await rm(staging, { force: true });
  }
  console.log('Updated positions from IMCCE Miriade and CelesTrak for ' + snapshot.epoch + '.');
}

try {
  await refresh();
} catch (error) {
  console.error('Could not refresh the ephemeris. ' + error.message + ' The existing snapshot is still available.');
  process.exitCode = 1;
}
