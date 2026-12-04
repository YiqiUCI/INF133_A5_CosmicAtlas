export const horizonsSource = {
  name: 'NASA JPL Horizons',
  url: 'https://ssd.jpl.nasa.gov/horizons/',
};

const millisecondsPerDay = 86_400_000;
const unixJulianDate = 2_440_587.5;

export function horizonsUrl(target, epoch) {
  const url = new URL('https://ssd.jpl.nasa.gov/api/horizons.api');
  const julianDate = unixJulianDate + epoch.getTime() / millisecondsPerDay;
  url.searchParams.set('format', 'json');
  const settings = {
    COMMAND: target, OBJ_DATA: 'NO', EPHEM_TYPE: 'VECTORS', CENTER: '500@10',
    TLIST: julianDate.toFixed(9), TLIST_TYPE: 'JD', TIME_TYPE: 'UT', TIME_DIGITS: 'FRACSEC',
    OUT_UNITS: 'AU-D', REF_SYSTEM: 'ICRF', REF_PLANE: 'FRAME',
    VEC_CORR: 'NONE', VEC_TABLE: '1', CSV_FORMAT: 'YES',
  };
  for (const [key, value] of Object.entries(settings)) url.searchParams.set(key, "'" + value + "'");
  return url;
}

export function parseHorizonsPosition(payload, name, epoch) {
  const result = payload.result;
  const label = 'NASA JPL Horizons (' + name + ')';
  if (payload.error || typeof result !== 'string') {
    throw new Error(label + ': ' + (payload.error || 'missing vector table.'));
  }

  const target = result.match(/^Target body name:[ \t]*(.+)/m)?.[1].split('{')[0];
  if (!target?.split(/\W+/).includes(name) || !/^Center body name:[ \t]*Sun \(10\)/m.test(result) ||
      !/^Output units[ \t]*:[ \t]*AU-D\s*$/m.test(result) ||
      !/^Reference frame[ \t]*:[ \t]*ICRF\s*$/m.test(result) ||
      !/^Output type[ \t]*:[ \t]*GEOMETRIC cartesian states\s*$/m.test(result) ||
      !/^Start time[ \t]*:[^\r\n]+\bUT[ \t]*\r?$/m.test(result)) {
    throw new Error(label + ': unexpected target, coordinate frame, units or time scale.');
  }

  const table = result.match(/^\$\$SOE\s+([\s\S]*?)^\$\$EOE/m)?.[1].trim();
  const fields = table?.split(',').map(field => field.trim());
  if (!fields || table.includes('\n') || fields.length < 5 || [fields[0], ...fields.slice(2, 5)].some(field => !field)) {
    throw new Error(label + ': expected a single position row.');
  }
  const time = (Number(fields[0]) - unixJulianDate) * millisecondsPerDay;
  const [x, y, z] = fields.slice(2, 5).map(Number);
  if (![x, y, z, time].every(Number.isFinite) || Math.abs(time - epoch.getTime()) > 1_000) {
    throw new Error(label + ': invalid X, Y, Z or unexpected timestamp.');
  }
  return { x, y, z };
}
