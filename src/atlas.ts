import ephemeris from './ephemeris.json';
import horizonsCatalog from './horizons-objects.json';
import spacecraftCatalog from './spacecraft.json';

export type Point = { x: number; y: number; z: number };
export type DistanceUnit = 'AU' | 'km';

export type SpaceObject = {
  id: string;
  name: string;
  kind: string;
  position: Point;
  description: string;
  related: string[];
  orbit?: {
    noradId: number;
    catalogName: string;
    periodMinutes: number;
    inclinationDegrees: number;
    epoch: string;
  };
};

const { coordinates } = ephemeris;
const kilometersPerAu = 149_597_870.7;
const wholeKilometers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function getEphemerisSource(object: SpaceObject) {
  const { horizons } = ephemeris.sources;
  if (horizons.objects.includes(object.id)) return horizons;
  if (!object.orbit) return ephemeris.sources.solarSystem;
  const { name, url } = ephemeris.sources.spacecraft;
  return { name, url: `${url}?CATNR=${object.orbit.noradId}&FORMAT=TLE` };
}

export function formatEpoch(epoch: string) {
  return `${epoch.slice(0, 10)} ${epoch.slice(11, 19)} UTC`;
}

export const ephemerisEpoch = formatEpoch(ephemeris.epoch);
export const examplePosition = {
  x: Number(coordinates.mars.x.toFixed(3)),
  y: Number(coordinates.mars.y.toFixed(3)),
  z: Number((coordinates.mars.z + 0.18).toFixed(3)),
};

const spacecraftIds = Object.keys(spacecraftCatalog) as (keyof typeof spacecraftCatalog)[];
const spacecraft: SpaceObject[] = spacecraftIds.map(id => {
  const { noradId, ...object } = spacecraftCatalog[id];
  return { id, ...object, position: coordinates[id], orbit: { noradId, ...ephemeris.orbits[id] } };
});
const horizonsIds = Object.keys(horizonsCatalog) as (keyof typeof horizonsCatalog)[];
const horizonsObjects: SpaceObject[] = horizonsIds.map(id => ({
  id, ...horizonsCatalog[id], position: coordinates[id],
}));

export const objects: SpaceObject[] = [
  {
    id: 'sun', name: 'Sun', kind: 'Star', position: coordinates.sun,
    description: 'The star at the center of our Solar System. Its gravity holds the planets in orbit, and its light gives Earth most of its energy.',
    related: ['mercury', 'venus', 'earth'],
  },
  {
    id: 'mercury', name: 'Mercury', kind: 'Planet', position: coordinates.mercury,
    description: 'The smallest planet and the closest to the Sun. Its rocky surface is covered in impact craters.',
    related: ['sun', 'venus'],
  },
  {
    id: 'venus', name: 'Venus', kind: 'Planet', position: coordinates.venus,
    description: 'A rocky planet wrapped in thick clouds. Its atmosphere traps so much heat that Venus has the hottest surface of any planet in our Solar System.',
    related: ['mercury', 'earth'],
  },
  {
    id: 'earth', name: 'Earth', kind: 'Planet', position: coordinates.earth,
    description: 'Our home is a rocky planet with vast oceans, a protective atmosphere, and the only life we know of. Explore the Moon and the spacecraft that orbit Earth.',
    related: ['moon', ...spacecraftIds],
  },
  {
    id: 'moon', name: 'Moon', kind: 'Natural satellite', position: coordinates.moon,
    description: 'Earth’s natural satellite. Its gravitational pull helps create ocean tides, and craters preserve a record of impacts on its surface.',
    related: ['earth', 'iss'],
  },
  {
    id: 'mars', name: 'Mars', kind: 'Planet', position: coordinates.mars,
    description: 'The red planet gets its color from iron-rich dust. Its surface holds evidence of ancient rivers and is home to Olympus Mons, the tallest volcano in the Solar System.',
    related: ['earth', 'ceres', 'jupiter'],
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'Gas giant', position: coordinates.jupiter,
    description: 'The largest planet in our Solar System. Its bands are fast-moving clouds, and its Great Red Spot is a long-lived storm.',
    related: ['europa', 'ganymede', 'mars', 'saturn'],
  },
  {
    id: 'saturn', name: 'Saturn', kind: 'Gas giant', position: coordinates.saturn,
    description: 'A gas giant best known for its wide rings. The rings are made mostly of ice, with pieces that range from tiny grains to much larger chunks.',
    related: ['titan', 'enceladus', 'jupiter', 'uranus'],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'Ice giant', position: coordinates.uranus,
    description: 'The seventh planet from the Sun. Uranus is an ice giant with a pale blue-green atmosphere.',
    related: ['saturn', 'neptune'],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'Ice giant', position: coordinates.neptune,
    description: 'The most distant of the eight planets. Neptune has a blue atmosphere with streaks of clouds and powerful storms.',
    related: ['uranus', 'pluto', 'haumea', 'makemake', 'eris'],
  },
  ...horizonsObjects,
  ...spacecraft,
];

export function distanceBetween(first: Point, second: Point) {
  return Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);
}

export function findNearest(position: Point) {
  const [first, ...rest] = objects;
  let nearest = { object: first, distance: distanceBetween(position, first.position) };
  for (const object of rest) {
    const distance = distanceBetween(position, object.position);
    if (distance < nearest.distance) nearest = { object, distance };
  }
  return nearest;
}

export function randomSpacecraftPosition(previousObjectId?: string): Point {
  const candidates = spacecraft.filter(({ id }) => id !== previousObjectId);
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  const neighborDistance = Math.min(...objects.filter(({ id }) => id !== target.id)
    .map(({ position }) => distanceBetween(target.position, position)));
  // Sample near individual objects so tightly clustered discoveries remain reachable.
  // A radius under half the neighbor distance stays inside the target's nearest region.
  const radius = Math.min(neighborDistance * 0.42, 0.3) * (0.4 + Math.random() * 0.6);
  const angle = Math.random() * Math.PI * 2;
  const height = 2 * Math.random() - 1;
  const horizontal = Math.sqrt(1 - height * height) * radius;
  const digits = radius < 0.01 ? 7 : 3;
  return {
    x: Number((target.position.x + Math.cos(angle) * horizontal).toFixed(digits)),
    y: Number((target.position.y + Math.sin(angle) * horizontal).toFixed(digits)),
    z: Number((target.position.z + height * radius).toFixed(digits)),
  };
}

export function formatDistance(distance: number, unit: DistanceUnit) {
  if (unit === 'km') {
    const kilometers = distance * kilometersPerAu;
    if (kilometers > 0 && kilometers < 0.001) return '<0.001 km';
    if (kilometers >= 1 && kilometers < 1e12) return `${wholeKilometers.format(kilometers)} km`;
    if (Number.isFinite(kilometers)) return `${Number(kilometers.toPrecision(3))} km`;
  }
  const number = distance > 0 && distance < 0.01 ? distance.toPrecision(3) : distance.toFixed(2);
  return `${Number(number)} AU`;
}

export function formatCoordinates({ x, y, z }: Point, unit: DistanceUnit) {
  const format = (value: number) => unit === 'km' ? Number((value * kilometersPerAu).toPrecision(16)) : value;
  return `X ${format(x)}   Y ${format(y)}   Z ${format(z)}`;
}

const coordinateNumber = '([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?)';
const coordinatePattern = new RegExp(`^(?:x\\s*[:=]?\\s*)?${coordinateNumber}[\\s,;]+(?:y\\s*[:=]?\\s*)?${coordinateNumber}[\\s,;]+(?:z\\s*[:=]?\\s*)?${coordinateNumber}$`, 'i');

export function parseCoordinates(input: string, unit: DistanceUnit): Point | null {
  const normalized = input.trim().replace(/^\((.*)\)$/, '$1').trim().replace(/[−–]/g, '-');
  const match = coordinatePattern.exec(normalized);
  if (!match) return null;
  const [, rawX, rawY, rawZ] = match;
  const scale = unit === 'km' ? kilometersPerAu : 1;
  const [x, y, z] = [Number(rawX) / scale, Number(rawY) / scale, Number(rawZ) / scale];
  return Number.isFinite(Math.hypot(x, y, z)) ? { x, y, z } : null;
}
