const API_ROOT = "https://api.reclaim.city/transit/v1";

export type LiveVehicle = {
  bus: string;
  route?: string;
  lat: number;
  lon: number;
  bearing?: number;
  fix_age_s: number;
  service?: string;
  ac?: boolean;
  distance_m?: number;
  map?: string;
};

export type LiveArrival = {
  at: string;
  route: string;
  towards?: string;
  bus?: string;
  in_min?: number;
  delay_min?: number;
  map?: string;
};

export type LiveFeed = {
  feedAge: number;
  vehicles: LiveVehicle[];
};

async function getJson<T>(url: URL, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Transit feed returned ${response.status}`);
  return response.json() as Promise<T>;
}

export async function fetchNearbyBuses(signal?: AbortSignal): Promise<LiveFeed> {
  const url = new URL(`${API_ROOT}/buses`);
  url.search = new URLSearchParams({
    system: "bmtc",
    lat: "12.936",
    lon: "77.663",
    radius_m: "5000",
    limit: "100",
  }).toString();
  const result = await getJson<{
    feed_age_s?: number;
    buses?: LiveVehicle[];
  }>(url, signal);
  const vehicles = (result.buses || []).filter(
    (bus) =>
      Number.isFinite(bus.lat) &&
      Number.isFinite(bus.lon) &&
      Number.isFinite(bus.fix_age_s) &&
      bus.fix_age_s < 300,
  );
  return { feedAge: result.feed_age_s ?? 0, vehicles };
}

export async function fetchLiveArrivals(
  stop: string,
  route: string,
  signal?: AbortSignal,
): Promise<LiveArrival[]> {
  const url = new URL(`${API_ROOT}/departures`);
  url.search = new URLSearchParams({
    system: "bmtc",
    stop,
    time: "now",
    window_min: "90",
    route,
  }).toString();
  const result = await getJson<{
    live?: { buses?: LiveArrival[] };
  }>(url, signal);
  return (result.live?.buses || []).filter(
    (arrival) => typeof arrival.in_min === "number" && arrival.in_min >= 0,
  );
}

export const liveRouteCodes: Record<string, string> = {
  "500D": "500-D",
  "500CA": "500-CA",
  "KIA-8": "KIA-8",
};
