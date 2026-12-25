export type Stop = {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  pathIndex: number;
  liveQuery: string;
};

export const routePath: [number, number][] = [
  [12.91734, 77.62263],
  [12.9169, 77.6260],
  [12.9163, 77.6300],
  [12.9145, 77.6345],
  [12.91282, 77.63805],
  [12.9160, 77.6425],
  [12.9200, 77.6467],
  [12.92452, 77.65028],
  [12.9248, 77.6528],
  [12.9236, 77.6585],
  [12.9225, 77.6604],
  [12.92141, 77.66196],
  [12.9240, 77.6690],
  [12.9270, 77.6730],
  [12.92921, 77.67704],
  [12.9290, 77.6788],
  [12.9284, 77.6798],
  [12.92807, 77.68085],
  [12.9300, 77.6830],
  [12.93182, 77.68707],
  [12.9360, 77.6910],
  [12.94096, 77.6964],
  [12.9446, 77.6989],
  [12.9482, 77.6998],
  [12.9500, 77.7002],
  [12.95191, 77.69979],
  [12.95652, 77.70111],
];

export const stops: Stop[] = [
  { id: "silk-board", name: "Silk Board", area: "Central Silk Board junction", lat: 12.91734, lng: 77.62263, pathIndex: 0, liveQuery: "Central Silk Board" },
  { id: "hsr", name: "HSR Layout", area: "HSR Layout BDA Complex", lat: 12.91282, lng: 77.63805, pathIndex: 4, liveQuery: "HSR Layout BDA Complex" },
  { id: "agara", name: "Agara", area: "Agara junction, Outer Ring Road", lat: 12.92452, lng: 77.65028, pathIndex: 7, liveQuery: "Agara Junction" },
  { id: "iblur", name: "Iblur", area: "Ibbalur junction, Outer Ring Road", lat: 12.92141, lng: 77.66196, pathIndex: 11, liveQuery: "Ibbalur" },
  { id: "bellandur", name: "Bellandur", area: "Bellanduru / ECO Space area", lat: 12.92921, lng: 77.67704, pathIndex: 14, liveQuery: "ECO Space (Intel)" },
  { id: "ecospace", name: "Ecospace", area: "ECO Space (Intel), Bellandur", lat: 12.92807, lng: 77.68085, pathIndex: 17, liveQuery: "ECO Space (Intel)" },
  { id: "devarabisanahalli", name: "Devarabisanahalli", area: "Devarabisanahalli Ring Road", lat: 12.93182, lng: 77.68707, pathIndex: 19, liveQuery: "Devarabisanahalli Ring Road" },
  { id: "kadubeesanahalli", name: "Kadubeesanahalli", area: "Kadubisanahalli underpass", lat: 12.94096, lng: 77.6964, pathIndex: 21, liveQuery: "Kadubisanahalli" },
  { id: "multiplex", name: "Marathahalli Multiplex", area: "Innovative Multiplex junction", lat: 12.95191, lng: 77.69979, pathIndex: 25, liveQuery: "Marathahalli Multiplex" },
  { id: "marathahalli", name: "Marathahalli", area: "Marathahalli Bridge, Outer Ring Road", lat: 12.95652, lng: 77.70111, pathIndex: 26, liveQuery: "Marathahalli Bridge" },
];

export type BusRoute = {
  id: string;
  destination: string;
  reverseDestination: string;
  kind: string;
  eta: number;
  ride: number;
  fare: number;
  crowd: "Seats available" | "Standing room";
  registration: string;
  ac: boolean;
  position: number;
};

export const buses: BusRoute[] = [
  {
    id: "500D",
    destination: "Hebbal",
    reverseDestination: "Silk Board",
    kind: "Ordinary",
    eta: 4,
    ride: 22,
    fare: 20,
    crowd: "Seats available",
    registration: "KA 57 F 3428",
    ac: false,
    position: 0.43,
  },
  {
    id: "500CA",
    destination: "ITPL",
    reverseDestination: "Banashankari",
    kind: "Ordinary",
    eta: 8,
    ride: 24,
    fare: 20,
    crowd: "Standing room",
    registration: "KA 57 F 2186",
    ac: false,
    position: 0.23,
  },
  {
    id: "KIA-8",
    destination: "Kempegowda Airport",
    reverseDestination: "Electronic City",
    kind: "Vayu Vajra · AC",
    eta: 12,
    ride: 18,
    fare: 50,
    crowd: "Seats available",
    registration: "KA 57 F 1902",
    ac: true,
    position: 0.06,
  },
];

export type Journey = { from: string; to: string };
export type SavedTrip = Journey & { id: string; route: string; name: string };
export type SavedPlace = { label: "Home" | "Work"; stopId: string };

export const defaultJourney: Journey = {
  from: "bellandur",
  to: "marathahalli",
};

export function getStop(id: string) {
  return stops.find((stop) => stop.id === id) || stops[4];
}

export function getEta(bus: BusRoute, tick: number) {
  const cycleLength = bus.eta * 6;
  return Math.max(1, bus.eta - Math.floor((tick % cycleLength) / 6));
}

export function getTripInfo(journey: Journey, bus: BusRoute) {
  const from = stops.findIndex((stop) => stop.id === journey.from);
  const to = stops.findIndex((stop) => stop.id === journey.to);
  const count = Math.max(1, Math.abs(to - from));
  return {
    stopCount: count,
    duration: Math.max(7, Math.round((bus.ride * count) / 5)),
    fare: bus.ac
      ? Math.max(35, count * 10)
      : Math.max(10, Math.round((count * 4) / 5) * 5),
    reverse: from > to,
  };
}

export function getJourneyStops(journey: Journey) {
  const from = stops.findIndex((stop) => stop.id === journey.from);
  const to = stops.findIndex((stop) => stop.id === journey.to);
  const selected = stops.slice(Math.min(from, to), Math.max(from, to) + 1);
  return from > to ? selected.reverse() : selected;
}

export function loadStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function storeValue(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* The demo still works when storage is unavailable. */
  }
}
