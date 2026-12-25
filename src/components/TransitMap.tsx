import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BusFront,
  ChevronRight,
  Clock3,
  Layers,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
} from "lucide-react";
import {
  buses,
  getStop,
  getTripInfo,
  routePath,
  stops,
} from "../data";
import type { BusRoute, Journey, Stop } from "../data";
import { liveRouteCodes } from "../live";
import type { LiveArrival, LiveVehicle } from "../live";

type TransitMapProps = {
  selected: BusRoute;
  journey: Journey;
  liveVehicles: LiveVehicle[];
  liveMode: boolean;
  selectedArrival?: LiveArrival;
  tick: number;
  playing: boolean;
  saved: boolean;
  focusStop: Stop | null;
  onSelect: (id: string) => void;
  onPlay: () => void;
  onSave: () => void;
  onDetails: () => void;
  onNotify: (message: string) => void;
};

const BUS_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.5-2.5a2.5 2.5 0 0 0-2.5-2.5H2a2.5 2.5 0 0 0-2.5 2.5c0 .8.5 2.5.5 2.5H6"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`;
const FLAG_SVG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>`;

function routeIdForCode(code?: string): string | undefined {
  if (!code) return undefined;
  const normalized = code.trim().toUpperCase();
  const byApiCode = Object.entries(liveRouteCodes).find(
    ([, apiCode]) => apiCode.toUpperCase() === normalized,
  );
  if (byApiCode) return byApiCode[0];
  return buses.find((bus) => bus.id.toUpperCase() === normalized.replace(/-/g, ""))
    ?.id;
}

function pointAtFraction(fraction: number): [number, number] {
  const clamped = Math.min(1, Math.max(0, fraction));
  const scaled = clamped * (routePath.length - 1);
  const index = Math.min(routePath.length - 2, Math.floor(scaled));
  const remainder = scaled - index;
  const [latA, lngA] = routePath[index];
  const [latB, lngB] = routePath[index + 1];
  return [latA + (latB - latA) * remainder, lngA + (lngB - lngA) * remainder];
}

export default function TransitMap({
  selected,
  journey,
  liveVehicles,
  liveMode,
  selectedArrival,
  tick,
  playing,
  saved,
  focusStop,
  onSelect,
  onPlay,
  onSave,
  onDetails,
  onNotify,
}: TransitMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const vehiclesLayerRef = useRef<L.LayerGroup | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [showStops, setShowStops] = useState(true);

  const from = getStop(journey.from);
  const to = getStop(journey.to);
  const tripInfo = getTripInfo(journey, selected);
  const destination = tripInfo.reverse
    ? selected.reverseDestination
    : selected.destination;
  const eta = selectedArrival?.in_min ?? Math.max(1, Math.round(selected.eta - (tick % 5) * 0.2));

  // Initialise the Leaflet map once.
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return undefined;
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true,
    });
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
        className: "city-basemap",
      },
    ).addTo(map);
    map.setView([12.936, 77.663], 13);
    mapRef.current = map;
    routeLayerRef.current = L.layerGroup().addTo(map);
    stopsLayerRef.current = L.layerGroup().addTo(map);
    vehiclesLayerRef.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      stopsLayerRef.current = null;
      vehiclesLayerRef.current = null;
    };
  }, []);

  // Fit the map to the traveller's journey whenever it changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const start = Math.min(from.pathIndex, to.pathIndex);
    const end = Math.max(from.pathIndex, to.pathIndex);
    const segment = routePath.slice(start, end + 1);
    if (segment.length > 1) {
      map.fitBounds(L.latLngBounds(segment), { padding: [36, 36] });
    }
  }, [from.pathIndex, to.pathIndex]);

  // Keep Leaflet happy when the map goes fullscreen.
  useEffect(() => {
    const timer = window.setTimeout(() => mapRef.current?.invalidateSize(), 380);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  // Focus a stop chosen elsewhere in the page (e.g. the route detail list).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusStop) return;
    map.flyTo([focusStop.lat, focusStop.lng], Math.max(map.getZoom(), 15), {
      duration: 0.7,
    });
    L.popup({ className: "stop-focus-popup", offset: [0, -6] })
      .setLatLng([focusStop.lat, focusStop.lng])
      .setContent(
        `<strong>${focusStop.name}</strong><br /><span>${focusStop.area}</span>`,
      )
      .openOn(map);
  }, [focusStop]);

  // Redraw route, stops and vehicles when live data / selection changes.
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    const stopsLayer = stopsLayerRef.current;
    const vehiclesLayer = vehiclesLayerRef.current;
    if (!map || !routeLayer || !stopsLayer || !vehiclesLayer) return;

    routeLayer.clearLayers();
    stopsLayer.clearLayers();
    vehiclesLayer.clearLayers();

    L.polyline(routePath, {
      color: "#f2b79d",
      weight: 3,
      opacity: 0.65,
      lineJoin: "round",
    }).addTo(routeLayer);

    const start = Math.min(from.pathIndex, to.pathIndex);
    const end = Math.max(from.pathIndex, to.pathIndex);
    const journeySegment = routePath.slice(start, end + 1);
    if (journeySegment.length > 1) {
      L.polyline(journeySegment, {
        color: "#ed7148",
        weight: 5,
        opacity: 0.95,
        lineJoin: "round",
      }).addTo(routeLayer);
    }

    stops.forEach((stop) => {
      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: 5,
        color: "#e98965",
        weight: 2,
        fillColor: "#ffffff",
        fillOpacity: 1,
      });
      marker.bindTooltip(stop.name, {
        direction: "top",
        offset: [0, -7],
        className: "stop-tooltip",
      });
      marker.addTo(stopsLayer);
    });
    if (showStops) {
      stopsLayer.addTo(map);
    } else {
      map.removeLayer(stopsLayer);
    }

    const fromIcon = L.divIcon({
      className: "bus-marker-root",
      html: `<div class="endpoint-marker"><span class="endpoint-label">${from.name}<small>BOARD HERE</small></span></div>`,
      iconSize: [21, 21],
      iconAnchor: [10, 10],
    });
    L.marker([from.lat, from.lng], { icon: fromIcon, interactive: false }).addTo(
      routeLayer,
    );

    const toIcon = L.divIcon({
      className: "bus-marker-root",
      html: `<div class="endpoint-marker destination"><span class="endpoint-label">${to.name}</span><span class="endpoint-center">${FLAG_SVG}</span></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    L.marker([to.lat, to.lng], { icon: toIcon, interactive: false }).addTo(
      routeLayer,
    );

    if (liveMode && liveVehicles.length > 0) {
      liveVehicles.forEach((vehicle) => {
        const routeId = routeIdForCode(vehicle.route);
        const active = routeId === selected.id;
        const label = vehicle.route || vehicle.bus || selected.id;
        const icon = L.divIcon({
          className: "bus-marker-root",
          html: `<div class="map-bus-marker ${active ? "active" : ""}"><span class="bus-marker-icon">${BUS_SVG}</span><span class="bus-marker-number">${label}</span>${active ? '<span class="bus-direction-arrow">›</span>' : ""}</div>`,
          iconSize: [86, 35],
          iconAnchor: [43, 17],
        });
        const marker = L.marker([vehicle.lat, vehicle.lon], { icon });
        const arrivalText =
          active && selectedArrival?.in_min !== undefined
            ? `${selectedArrival.in_min}<span>min away</span>`
            : `${label}`;
        marker.bindPopup(
          `<div class="bus-map-popup"><div class="popup-eyebrow">LIVE BMTC GPS · ${vehicle.bus}</div><div class="popup-arrival">${arrivalText}${active ? `<span class="popup-bus-number">${label}</span>` : ""}</div><div class="popup-caption"><span>${vehicle.service || "BMTC"}</span><span>·</span><span>fix ${vehicle.fix_age_s}s old</span></div></div>`,
          { className: "namma-popup", offset: [0, -4] },
        );
        marker.on("click", () => {
          if (routeId) onSelect(routeId);
        });
        marker.addTo(vehiclesLayer);
      });
    } else {
      const travelled = (selected.position + tick * 0.008) % 1;
      const fraction = tripInfo.reverse ? 1 - travelled : travelled;
      const [lat, lng] = pointAtFraction(fraction);
      const icon = L.divIcon({
        className: "bus-marker-root",
        html: `<div class="map-bus-marker active"><span class="bus-marker-icon">${BUS_SVG}</span><span class="bus-marker-number">${selected.id}</span><span class="bus-direction-arrow">›</span></div>`,
        iconSize: [86, 35],
        iconAnchor: [43, 17],
      });
      const marker = L.marker([lat, lng], { icon });
      marker.bindPopup(
        `<div class="bus-map-popup"><div class="popup-eyebrow">DEMO BUS · ${selected.id}</div><div class="popup-arrival">${eta}<span>min away</span><span class="popup-bus-number">${selected.id}</span></div><div class="popup-caption"><span>Towards ${destination}</span></div></div>`,
        { className: "namma-popup", offset: [0, -4] },
      );
      marker.on("click", () => onSelect(selected.id));
      marker.addTo(vehiclesLayer);
    }
  }, [
    from,
    to,
    liveMode,
    liveVehicles,
    selected,
    selectedArrival,
    showStops,
    tick,
    tripInfo.reverse,
    destination,
    eta,
    onSelect,
  ]);

  const fitJourney = () => {
    const map = mapRef.current;
    if (!map) return;
    const start = Math.min(from.pathIndex, to.pathIndex);
    const end = Math.max(from.pathIndex, to.pathIndex);
    map.fitBounds(L.latLngBounds(routePath.slice(start, end + 1)), {
      padding: [36, 36],
    });
  };

  return (
    <section
      className={`transit-map ${expanded ? "map-expanded" : ""}`}
      aria-label="Live Bengaluru bus map"
    >
      <div className="map-canvas" ref={mapContainerRef} />
      <div className="map-top-gradient" />

      <div className="map-toolbar">
        <div className="map-view-label">
          <Layers size={14} />
          <span>On the map</span>
          <span className="map-label-divider" />
          <span className="map-bus-count">
            {liveMode
              ? `${liveVehicles.length} live ${liveVehicles.length === 1 ? "bus" : "buses"}`
              : "Demo preview"}
          </span>
        </div>
        <div className="map-toolbar-right">
          <div className={`demo-gps ${liveMode ? "running" : ""}`}>
            <span className="gps-dot" />
            <span>{liveMode ? "Live BMTC GPS" : "Demo GPS"}</span>
            <ArrowUpRight size={9} />
          </div>
          <button
            type="button"
            className="map-square-button"
            aria-label={expanded ? "Exit fullscreen map" : "Expand map"}
            title={expanded ? "Exit fullscreen" : "Expand map"}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      <div className="map-zoom-controls">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => mapRef.current?.zoomIn()}
        >
          <Plus size={16} />
        </button>
        <span />
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => mapRef.current?.zoomOut()}
        >
          <Minus size={16} />
        </button>
      </div>

      <div className="map-extra-controls">
        <button
          type="button"
          className="map-square-button"
          aria-label={
            playing ? "Pause demo bus movement" : "Play demo bus movement"
          }
          title={playing ? "Pause demo movement" : "Play demo movement"}
          onClick={onPlay}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          type="button"
          className="map-square-button"
          aria-label="Center map on your route"
          title="Center on your route"
          onClick={fitJourney}
        >
          <LocateFixed size={15} />
        </button>
        <button
          type="button"
          className={`map-square-button ${showStops ? "is-active" : ""}`}
          aria-label="Toggle bus stops"
          title="Toggle bus stops"
          aria-pressed={showStops}
          onClick={() => {
            setShowStops((value) => !value);
          }}
        >
          <Layers size={15} />
        </button>
      </div>

      <div className="map-legend">
        <span className="legend-line" />
        <span>Your route</span>
        <span className="legend-stop" />
        <span>Bus stop</span>
      </div>

      <div className="map-bottom-panel">
        <div className="map-bottom-main">
          <div className="summary-bus-icon">
            <BusFront size={21} />
          </div>
          <div className="summary-route">
            <div className="summary-title">
              <strong>{selected.id}</strong>
              <span>towards {destination}</span>
            </div>
            <div className="summary-stops">
              <span>{from.name}</span>
              <ArrowRight size={11} />
              <span>{to.name}</span>
            </div>
          </div>
          <button
            type="button"
            className={`save-map-trip ${saved ? "is-saved" : ""}`}
            aria-label={saved ? "Unsave this trip" : "Save this trip"}
            title={saved ? "Unsave this trip" : "Save this trip"}
            aria-pressed={saved}
            onClick={onSave}
          >
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          </button>
          <span className="summary-divider" />
          <div className="summary-stat">
            <strong>
              {eta} <span>min</span>
            </strong>
            <small>
              <Clock3 size={9} />
              {liveMode ? <>live ETA at {from.name}</> : "demo ETA"}
            </small>
          </div>
          <div className="summary-stat">
            <strong>{liveMode ? liveVehicles.length : 1}</strong>
            <small>{liveMode ? "nearby live buses" : "demo bus on map"}</small>
          </div>
          <button
            type="button"
            className="view-route-button"
            onClick={() => {
              onDetails();
              onNotify(
                `Showing your ${selected.id} journey from ${from.name} to ${to.name}.`,
              );
            }}
          >
            View route <ChevronRight size={13} />
          </button>
        </div>
        <div className="map-bottom-note">
          <span>
            <span
              className={liveMode ? "tiny-green-dot" : "tiny-orange-dot"}
            />
            {liveMode
              ? `Community BMTC feed · ${liveVehicles.length} recent GPS ${liveVehicles.length === 1 ? "fix" : "fixes"}`
              : "Demo preview · live feed unavailable"}
          </span>
          <span className="map-note-arrival">
            {liveMode && selectedArrival?.in_min !== undefined ? (
              <>
                Live arrival <strong>{selectedArrival.in_min} min</strong>
              </>
            ) : liveMode ? (
              "Live arrival unavailable"
            ) : (
              <>
                Demo arrival <strong>{eta} min</strong>
              </>
            )}
          </span>
        </div>
      </div>

      <div className="map-attribution">
        ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>{" "}
        · ©{" "}
        <a href="https://carto.com/" target="_blank" rel="noreferrer">
          CARTO
        </a>
      </div>
    </section>
  );
}
