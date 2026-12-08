/**
 * The Charleston weather page: reads the latest reading from an OpenX warm query
 * on the server and renders it as one HTML page. The API key never reaches the browser.
 *
 * The warm query must answer one row with these columns (any order):
 * TemperatureF, WindSpeedMph, HumidityPct, WeatherCode, ObservedAt.
 *
 * @module
 */

export type WeatherConfig = {
  /** OpenX API key, sent as a bearer token. */
  ApiKey?: string;
  /** OpenX API base, without a trailing slash. */
  ApiBase: string;
  /** The warm query's lookup or API path. */
  Query: string;
  /** Injected for tests. */
  Fetch?: typeof fetch;
};

export type Reading = {
  TemperatureF: number;
  WindSpeedMph: number;
  HumidityPct: number;
  WeatherCode: number;
  ObservedAt: string;
};

type WarmQueryAnswer = {
  Outputs?: Record<string, {
    Status: string;
    Columns?: { Name: string }[];
    Rows?: unknown[][];
    Message?: string;
  }>;
};

/** WMO weather codes, as Open-Meteo documents them. */
const CONDITIONS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Freezing fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Heavy freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light showers',
  81: 'Showers',
  82: 'Violent showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
};

export function createServe(config: WeatherConfig): (req: Request) => Promise<Response> {
  const doFetch = config.Fetch ?? fetch;

  return async (req: Request): Promise<Response> => {
    const path = new URL(req.url).pathname;
    if (req.method !== 'GET' || (path !== '/' && path !== '')) {
      return new Response('Not Found', { status: 404 });
    }

    if (!config.ApiKey) {
      return page(
        'Not configured',
        '<p>Set the <code>OX_API_KEY</code> secret on this workbench and deploy again.</p>',
        503,
      );
    }

    let res: Response;
    try {
      res = await doFetch(`${config.ApiBase}/warm-queries/${encodeURIComponent(config.Query)}`, {
        headers: { Authorization: `Bearer ${config.ApiKey}` },
      });
    } catch (err) {
      return page('Weather unavailable', `<p>Could not reach OpenX: ${esc(String(err))}</p>`, 502);
    }

    if (!res.ok) {
      const body = (await res.text()).slice(0, 500);
      return page('Weather unavailable', `<p>OpenX answered ${res.status}.</p><pre>${esc(body)}</pre>`, 502);
    }

    const output = ((await res.json()) as WarmQueryAnswer).Outputs?.result;
    if (!output || output.Status !== 'Succeeded') {
      return page(
        'Weather unavailable',
        `<p>The warm query did not succeed: ${esc(output?.Message ?? 'no result')}</p>`,
        502,
      );
    }

    const reading = toReading(output.Columns ?? [], output.Rows?.[0]);
    if (!reading) {
      return page(
        'No reading yet',
        '<p>No weather has arrived for Charleston yet. Try again in a few minutes.</p>',
        200,
      );
    }

    return renderWeather(reading);
  };
}

function toReading(columns: { Name: string }[], row?: unknown[]): Reading | undefined {
  if (!row) return undefined;
  const value = (name: string) => row[columns.findIndex((c) => c.Name === name)];
  return {
    TemperatureF: Number(value('TemperatureF')),
    WindSpeedMph: Number(value('WindSpeedMph')),
    HumidityPct: Number(value('HumidityPct')),
    WeatherCode: Number(value('WeatherCode')),
    ObservedAt: String(value('ObservedAt')),
  };
}

function renderWeather(r: Reading): Response {
  const conditions = CONDITIONS[r.WeatherCode] ?? `Weather code ${r.WeatherCode}`;
  // Open-Meteo times are UTC; a time without a zone is read as UTC.
  const iso = /Z$|[+-]\d\d:\d\d$/.test(r.ObservedAt) ? r.ObservedAt : `${r.ObservedAt}Z`;
  const observed = new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  return page(
    'Charleston, SC',
    `<div class="temp">${Math.round(r.TemperatureF)}°F</div>
    <div class="cond">${esc(conditions)}</div>
    <dl>
      <div><dt>Wind</dt><dd>${Math.round(r.WindSpeedMph)} mph</dd></div>
      <div><dt>Humidity</dt><dd>${Math.round(r.HumidityPct)}%</dd></div>
    </dl>
    <p class="meta">Observed ${esc(observed)} · Open-Meteo via OpenX</p>`,
  );
}

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="300">
  <title>${esc(title)} weather</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center;
      background: #0f172a; color: #e2e8f0; }
    main { text-align: center; padding: 2rem; }
    h1 { font-weight: 500; font-size: 1.25rem; margin: 0 0 1rem; color: #94a3b8; }
    .temp { font-size: 5rem; font-weight: 300; line-height: 1; }
    .cond { font-size: 1.5rem; margin: .5rem 0 1.5rem; }
    dl { display: flex; gap: 2.5rem; justify-content: center; margin: 0; }
    dt { font-size: .8rem; text-transform: uppercase; letter-spacing: .05em; color: #94a3b8; }
    dd { margin: .25rem 0 0; font-size: 1.25rem; }
    .meta { margin-top: 2rem; font-size: .8rem; color: #64748b; }
    pre { text-align: left; white-space: pre-wrap; color: #94a3b8; }
  </style>
</head>
<body><main><h1>${esc(title)}</h1>${body}</main></body>
</html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
