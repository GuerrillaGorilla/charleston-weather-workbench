import { assertEquals, assertStringIncludes } from '@std/assert';
import { createServe } from './weather.ts';

const answer = {
  Engine: 'steps',
  Outputs: {
    result: {
      Status: 'Succeeded',
      Columns: [
        { Name: 'ObservedAt', Type: 'datetime' },
        { Name: 'TemperatureF', Type: 'real' },
        { Name: 'WindSpeedMph', Type: 'real' },
        { Name: 'HumidityPct', Type: 'long' },
        { Name: 'WeatherCode', Type: 'long' },
      ],
      Rows: [['2026-12-08T20:45:00Z', 61.7, 9.4, 58, 2]],
      Page: { Truncated: false },
    },
  },
};

function serveWith(res: Response, apiKey = 'test-key') {
  const calls: { url: string; auth: string | null }[] = [];
  const serve = createServe({
    ApiKey: apiKey,
    ApiBase: 'https://openx.example/ox-api',
    Query: 'charleston-weather-now',
    Fetch: (input, init) => {
      calls.push({ url: String(input), auth: new Headers(init?.headers).get('Authorization') });
      return Promise.resolve(res.clone());
    },
  });
  return { serve, calls };
}

Deno.test('renders the latest reading from the warm query', async () => {
  const { serve, calls } = serveWith(Response.json(answer));
  const res = await serve(new Request('http://localhost/'));
  const html = await res.text();

  assertEquals(res.status, 200);
  assertEquals(calls, [{
    url: 'https://openx.example/ox-api/warm-queries/charleston-weather-now',
    auth: 'Bearer test-key',
  }]);
  assertStringIncludes(html, '62°F');
  assertStringIncludes(html, 'Partly cloudy');
  assertStringIncludes(html, '9 mph');
  assertStringIncludes(html, '58%');
  assertStringIncludes(html, '3:45 PM EST');
});

Deno.test('says so when no reading has arrived', async () => {
  const empty = structuredClone(answer);
  empty.Outputs.result.Rows = [];
  const { serve } = serveWith(Response.json(empty));
  const html = await (await serve(new Request('http://localhost/'))).text();
  assertStringIncludes(html, 'No reading yet');
});

Deno.test('reports an OpenX error without leaking the key', async () => {
  const { serve } = serveWith(new Response('{"HasError":true}', { status: 401 }));
  const res = await serve(new Request('http://localhost/'));
  const html = await res.text();
  assertEquals(res.status, 502);
  assertStringIncludes(html, 'OpenX answered 401');
  assertEquals(html.includes('test-key'), false);
});

Deno.test('asks for the key when it is not set', async () => {
  const { serve, calls } = serveWith(Response.json(answer), '');
  const res = await serve(new Request('http://localhost/'));
  assertEquals(res.status, 503);
  assertEquals(calls.length, 0);
});

Deno.test('404s other paths', async () => {
  const { serve } = serveWith(Response.json(answer));
  assertEquals((await serve(new Request('http://localhost/nope'))).status, 404);
});
