import { StrictMode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import type { FormEvent, ReactNode } from 'react';
import {
  distanceBetween, ephemerisEpoch, examplePosition, findNearest, formatCoordinates, formatDistance, formatEpoch,
  getEphemerisSource, objects, parseCoordinates, randomPosition,
} from './atlas';
import type { Point, SpaceObject } from './atlas';
import './styles.css';

const artwork = import.meta.glob<string>('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
const atlasHref = (id: string) => '#/objects/' + id;
const exampleCoordinates = `${examplePosition.x}, ${examplePosition.y}, ${examplePosition.z}`;

const iconPaths = {
  search: <><circle cx="10.75" cy="10.75" r="6.75" /><path d="m16 16 4.5 4.5" /></>,
  shuffle: <><path d="M3 6h2c6 0 8 12 14 12h2m-4-4 4 4-4 4M3 18h2c1.7 0 3.1-1.2 4.4-2.8M14.6 8.8C15.9 7.2 17.3 6 19 6h2m-4-4 4 4-4 4" /></>,
  left: <path d="M21 12H3m7-7-7 7 7 7" />,
  right: <path d="M3 12h18m-7-7 7 7-7 7" />,
};

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconPaths[name]}
    </svg>
  );
}

function readRoute() {
  return window.location.hash.slice(1) || '/';
}

function watchRoute(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

type Discovery = ReturnType<typeof findNearest> & { position: Point; sequence: number };

function ObjectImage({ object, className }: { object: SpaceObject; className: string }) {
  return <img className={className} src={artwork['./assets/' + object.id + '.webp']} alt="" draggable={false} />;
}

function SearchPage({ query, result, error, onInput, onSearch, onRandom, onRandomSpacecraft, onExample }: {
  query: string;
  result: Discovery | null;
  error: string;
  onInput: (value: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onRandom: () => void;
  onRandomSpacecraft: () => void;
  onExample: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function tryExample() {
    inputRef.current?.focus();
    onExample();
  }

  return (
    <div className="explorer" data-discovered={Boolean(result)}>
      <h1 className="sr-only">Cosmic Atlas</h1>
      <div className="search-area">
        <form role="search" className="search-bar" onSubmit={onSearch}>
          <button type="submit" className="search-submit" aria-label="Search coordinates"><Icon name="search" /></button>
          <input id="atlas-coordinates" ref={inputRef} type="text" aria-label="Enter coordinates" aria-describedby="coordinate-hint"
            aria-invalid={Boolean(error)} aria-errormessage={error ? 'coordinate-error' : undefined}
            placeholder="Enter coordinates" value={query} onChange={(event) => onInput(event.target.value)}
            autoComplete="off" autoCapitalize="off" spellCheck={false} />
          <button type="button" className="random-button blue-control" onClick={onRandom}><Icon name="shuffle" />Random</button>
        </form>
        <div className="coordinate-help">
          <span id="coordinate-hint" className={result ? 'sr-only' : undefined}>Enter X, Y, Z in astronomical units (AU), then press Enter.</span>
          {!result && <button type="button" className="coordinate-example" onClick={tryExample}>Try {exampleCoordinates}</button>}
          <button type="button" className="coordinate-example" onClick={onRandomSpacecraft}>Random spacecraft</button>
        </div>
        {error && <p className="search-error" id="coordinate-error" role="alert">{error}</p>}
      </div>
      <div className="sr-only" role="status">
        {result && result.object.name + ' is the nearest object, ' + formatDistance(result.distance) + ' away.'}
      </div>
      {result && (
        <section className={`discovery${result.object.orbit ? ' spacecraft-discovery' : ''}`} key={result.sequence} aria-labelledby="discovery-name">
          <div className="discovery-image">
            <ObjectImage object={result.object} className="planet-image" />
          </div>
          <div className="discovery-copy">
            <h2 id="discovery-name">{result.object.name}</h2>
            <p>Nearest object <span aria-hidden="true">·</span> {formatDistance(result.distance)}</p>
            <a className="details-button blue-control" href={atlasHref(result.object.id)}>View details <Icon name="right" /></a>
            <p className="snapshot-note">Positions at {ephemerisEpoch}</p>
          </div>
        </section>
      )}
    </div>
  );
}

function ObjectDetails({ object, position }: { object: SpaceObject; position?: Point }) {
  const related = object.related.flatMap((id) => objects.filter((candidate) => candidate.id === id));
  const source = getEphemerisSource(object);

  return (
    <article className="details">
      <a href="#/" className="back-link"><Icon name="left" />Back to search</a>
      <div className="details-grid">
        <div className="details-image"><ObjectImage object={object} className="planet-image" /></div>
        <div className="details-copy">
          <h1>{object.name}</h1>
          <p className="object-kind">{object.kind}</p>
          <p className="object-description">{object.description}</p>
          <dl className="object-facts">
            {position && <div><dt>Distance from you</dt><dd>{formatDistance(distanceBetween(position, object.position))}</dd></div>}
            <div><dt>Sun-centered coordinates</dt><dd>{formatCoordinates(object.position)} AU</dd></div>
            <div><dt>Data snapshot</dt><dd>{ephemerisEpoch}<br /><a className="data-source" href={source.url} target="_blank" rel="noreferrer">{source.name}</a></dd></div>
            {object.orbit && <>
              <div><dt>Catalog entry</dt><dd>{object.orbit.catalogName} · NORAD {object.orbit.noradId}</dd></div>
              <div><dt>Orbital period</dt><dd>{object.orbit.periodMinutes} min</dd></div>
              <div><dt>Orbital inclination</dt><dd>{object.orbit.inclinationDegrees.toFixed(2)}°</dd></div>
              <div><dt>Orbit elements dated</dt><dd>{formatEpoch(object.orbit.epoch)}</dd></div>
            </>}
          </dl>
          <section className="related" aria-labelledby="related-heading">
            <h2 id="related-heading">Related objects</h2>
            <ul>
              {related.map((item) => (
                <li key={item.id}>
                  <a href={atlasHref(item.id)}>
                    <ObjectImage object={item} className="related-image" />
                    <span>{item.name}</span>
                    <Icon name="right" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </article>
  );
}

function App() {
  const path = useSyncExternalStore(watchRoute, readRoute);
  const object = objects.find(({ id }) => path === '/objects/' + id);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Discovery | null>(null);
  const [error, setError] = useState('');
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(path);

  useEffect(() => {
    document.title = object ? object.name + ' | Cosmic Atlas' : 'Cosmic Atlas';
    if (lastPath.current === path) return;
    lastPath.current = path;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [path, object]);

  function discover(position: Point) {
    setQuery(formatCoordinates(position));
    setError('');
    setResult((previous) => ({ ...findNearest(position), position, sequence: (previous?.sequence ?? 0) + 1 }));
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const position = parseCoordinates(query);
    if (position) {
      discover(position);
    } else {
      setError(`Use spaces or commas between three numbers, for example ${exampleCoordinates}.`);
    }
  }

  function handleInput(value: string) {
    setQuery(value);
    setError('');
    if (!value.trim()) setResult(null);
  }

  let page: ReactNode;
  if (object) {
    page = <ObjectDetails object={object} position={result?.position} />;
  } else if (path === '/') {
    page = <SearchPage query={query} result={result} error={error} onInput={handleInput} onSearch={handleSearch}
      onRandom={() => discover(randomPosition(result?.object.id))}
      onRandomSpacecraft={() => discover(randomPosition(result?.object.id, true))}
      onExample={() => discover(examplePosition)} />;
  } else {
    page = <article className="details"><h1>Object not found</h1><a href="#/" className="back-link"><Icon name="left" />Back to search</a></article>;
  }

  return <main key={path} ref={main} tabIndex={-1}>{page}</main>;
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
