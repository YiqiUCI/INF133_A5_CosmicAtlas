import { MakeTime, RotateVector, Rotation_EQD_EQJ, SiderealTime, Vector } from 'astronomy-engine';
import satellite from 'satellite.js';

const millisecondsPerDay = 86_400_000;
const minutesPerDay = 1_440;
const unixJulianDate = 2_440_587.5;
const kilometersPerAU = 149_597_870.7;

function isValidTleLine(line) {
  if (line?.length !== 69 || !/^\d$/.test(line[68])) return false;
  let sum = 0;
  for (const character of line.slice(0, -1)) {
    if (character === '-') sum += 1;
    else if (character >= '0' && character <= '9') sum += Number(character);
  }
  return sum % 10 === Number(line[68]);
}

export function parseOrbit(tle, noradId) {
  const lines = tle.split(/\r?\n/).map(line => line.trimEnd()).filter(Boolean);
  const prefix = String(noradId).padStart(5, '0');
  const index = lines.findIndex(line => line.startsWith('1 ' + prefix));
  const catalogName = lines[index - 1]?.trim().replace(/^0 /, '');
  const first = lines[index];
  const second = lines[index + 1];

  if (!catalogName || !second?.startsWith('2 ' + prefix) || !isValidTleLine(first) || !isValidTleLine(second)) {
    throw new Error('CelesTrak: expected a valid TLE for NORAD ' + noradId + '.');
  }

  const record = satellite.twoline2satrec(first, second);
  const revolutionsPerDay = Number(second.slice(52, 63));
  const inclinationDegrees = Number(second.slice(8, 16));
  if (record.error !== 0 || !Number.isFinite(record.jdsatepoch) ||
      !Number.isFinite(revolutionsPerDay) || revolutionsPerDay <= 0 ||
      !Number.isFinite(inclinationDegrees) || inclinationDegrees < 0 || inclinationDegrees > 180) {
    throw new Error('CelesTrak: could not initialize the orbit for ' + catalogName + '.');
  }

  return {
    record,
    data: {
      catalogName,
      inclinationDegrees,
      periodMinutes: Number((minutesPerDay / revolutionsPerDay).toFixed(2)),
      epoch: new Date(Math.round((record.jdsatepoch - unixJulianDate) * millisecondsPerDay)).toISOString(),
    },
  };
}

export function heliocentricPosition(orbit, epoch, earth) {
  const minutes = (epoch.getTime() / millisecondsPerDay + unixJulianDate - orbit.record.jdsatepoch) * minutesPerDay;
  // Keep the estimate close to the time of the supplied CelesTrak orbit.
  if (Math.abs(minutes) > 2 * minutesPerDay) {
    throw new Error(orbit.data.catalogName + ': choose a time within two days of the orbit epoch.');
  }
  const position = satellite.sgp4(orbit.record, minutes)?.position;
  if (orbit.record.error !== 0 || !position || ![position.x, position.y, position.z].every(Number.isFinite)) {
    throw new Error('Could not estimate the position of ' + orbit.data.catalogName + ' at the requested time.');
  }

  const time = MakeTime(epoch);
  // SGP4 gives Earth-centered TEME. GAST - GMST rotates into true equator/equinox of date.
  const angle = SiderealTime(time) * Math.PI / 12 - satellite.gstime(epoch);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const ofDate = new Vector(
    (position.x * cos - position.y * sin) / kilometersPerAU,
    (position.x * sin + position.y * cos) / kilometersPerAU,
    position.z / kilometersPerAU,
    time,
  );
  const offset = RotateVector(Rotation_EQD_EQJ(time), ofDate);
  return {
    x: Number((earth.x + offset.x).toFixed(10)),
    y: Number((earth.y + offset.y).toFixed(10)),
    z: Number((earth.z + offset.z).toFixed(10)),
  };
}
