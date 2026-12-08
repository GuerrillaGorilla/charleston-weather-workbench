# Charleston Weather workbench

A one-page OpenX workbench that shows the current weather for Charleston, SC.

```
Open-Meteo API source → data connection → Data Fabric → warm query → this workbench (Web) → browser
```

The page's server calls the warm query `charleston-weather-now` with an OpenX API key and renders the newest reading.
The key stays on the server; the browser only gets HTML. The page refreshes itself every 5 minutes.

## The warm query it reads

`GET {OX_API_BASE}/warm-queries/{OX_WEATHER_QUERY}`, whose `result` output answers one row with these columns (any
order): `TemperatureF`, `WindSpeedMph`, `HumidityPct`, `WeatherCode` (WMO), `ObservedAt` (UTC).

## Env

Set on the workbench in OpenX, each as a `$secret:` reference.

| Key                | Required | Default                           |
| ------------------ | -------- | --------------------------------- |
| `OX_API_KEY`       | yes      |                                   |
| `OX_API_BASE`      | no       | `https://openx.fathym.com/ox-api` |
| `OX_WEATHER_QUERY` | no       | `charleston-weather-now`          |

## Host it in OpenX

Source: this repo, Ref `main`, Entry `workbench.ts`. APISlug `charleston-weather`. Enable the `Web` mode. Set **Who may
call this mode** to **None** (it's a public page). Once deployed:

```
https://openx.fathym.com/ox-api/w/<workspace id>/workbenches/charleston-weather/Web/
```

## Local

```
deno task test     # handler tests, no network
deno task check    # fmt, lint, type-check
OX_API_KEY=... deno task web
```
