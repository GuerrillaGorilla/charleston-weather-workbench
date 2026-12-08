/**
 * Charleston Weather workbench: one Web mode that shows the current weather for
 * Charleston, SC, read from an OpenX warm query.
 *
 * Env (each set as a secret on the workbench in OpenX):
 * - OX_API_KEY (required): an OpenX API key that can run the warm query.
 * - OX_API_BASE (optional): defaults to https://openx.fathym.com/ox-api.
 * - OX_WEATHER_QUERY (optional): the warm query's lookup, defaults to charleston-weather-now.
 *
 * @module
 */
import { WebMode, Workbench, type WorkbenchBuilder } from '@fathym/fai/workbenches';
import { createServe } from './src/weather.ts';

const serve = createServe({
  ApiKey: Deno.env.get('OX_API_KEY'),
  ApiBase: Deno.env.get('OX_API_BASE') ?? 'https://openx.fathym.com/ox-api',
  Query: Deno.env.get('OX_WEATHER_QUERY') ?? 'charleston-weather-now',
});

const workbench: WorkbenchBuilder = Workbench(
  'charleston-weather',
  'Shows the current weather for Charleston, SC from an OpenX warm query.',
).Modes({ Web: WebMode({ handler: serve }).Ports(4969) });

export default workbench;
