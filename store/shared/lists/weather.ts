import type { Collection } from '../content.js'

/** Clocks a place can keep: the name each has among the world's time zones (the window reads its time, its
 * days and its sun by it), and how the form words it. A choice, and not words, so that no place is given a
 * clock the browser does not know, which would stop the window being drawn. */
const ZONES = [
  { id: 'Pacific/Honolulu', name: 'Hawaii (Honolulu)' },
  { id: 'America/Anchorage', name: 'Alaska (Anchorage)' },
  { id: 'America/Los_Angeles', name: 'Pacific (Los Angeles)' },
  { id: 'America/Phoenix', name: 'Arizona (Phoenix)' },
  { id: 'America/Denver', name: 'Mountain (Denver)' },
  { id: 'America/Chicago', name: 'Central (Chicago)' },
  { id: 'America/New_York', name: 'Eastern (New York)' },
  { id: 'America/Puerto_Rico', name: 'Atlantic (Puerto Rico)' },
  { id: 'America/Toronto', name: 'Toronto' },
  { id: 'America/Mexico_City', name: 'Mexico City' },
  { id: 'America/Sao_Paulo', name: 'São Paulo' },
  { id: 'Europe/London', name: 'London' },
  { id: 'Europe/Lisbon', name: 'Lisbon' },
  { id: 'Europe/Paris', name: 'Paris' },
  { id: 'Europe/Berlin', name: 'Berlin' },
  { id: 'Europe/Stockholm', name: 'Stockholm' },
  { id: 'Europe/Athens', name: 'Athens' },
  { id: 'Asia/Jerusalem', name: 'Jerusalem' },
  { id: 'Asia/Dubai', name: 'Dubai' },
  { id: 'Asia/Kolkata', name: 'India (Kolkata)' },
  { id: 'Asia/Singapore', name: 'Singapore' },
  { id: 'Asia/Hong_Kong', name: 'Hong Kong' },
  { id: 'Asia/Shanghai', name: 'Shanghai' },
  { id: 'Asia/Seoul', name: 'Seoul' },
  { id: 'Asia/Tokyo', name: 'Tokyo' },
  { id: 'Australia/Sydney', name: 'Sydney' },
  { id: 'Pacific/Auckland', name: 'Auckland' },
] as const

/** Weather: its places (the desk's src/os/weather.ts). */
export const WEATHER: Collection[] = [
  {
    id: 'weather.places',
    app: 'weather',
    name: 'Places',
    one: 'place',
    title: 'name',
    most: 12,
    least: 1,
    note: 'The places down the side of the window, in their order. The widget on the desk is always San Francisco. A new place begins where San Francisco is, until it is given its own latitude, longitude and time zone.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 40, required: true, placeholder: 'San Francisco' },
      { id: 'lat', name: 'Latitude', kind: 'number', min: -90, max: 90, start: 37.7749, hint: 'In degrees: north is more than 0, south less. San Francisco is 37.7749.' },
      { id: 'lon', name: 'Longitude', kind: 'number', min: -180, max: 180, start: -122.4194, hint: 'In degrees: east is more than 0, west less. San Francisco is -122.4194.' },
      { id: 'zone', name: 'Time zone', kind: 'choice', choices: ZONES, start: 'America/Los_Angeles' },
      {
        id: 'service',
        name: 'Forecast from',
        kind: 'choice',
        choices: [
          { id: 'nws', name: 'National Weather Service' },
          { id: 'met', name: 'MET Norway' },
        ],
        hint: 'The National Weather Service forecasts the United States alone; MET Norway forecasts anywhere.',
      },
    ],
  },
]
