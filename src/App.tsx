import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Armchair,
  Bell,
  BellRing,
  Bookmark,
  BriefcaseBusiness,
  BusFront,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Flag,
  Heart,
  House,
  Info,
  LoaderCircle,
  MapPin,
  Menu,
  Navigation,
  Plus,
  RefreshCw,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import TransitMap from "./components/TransitMap";
import {
  buses,
  defaultJourney,
  getJourneyStops,
  getStop,
  getTripInfo,
  loadStored,
  stops,
  storeValue,
} from "./data";
import type { BusRoute, Journey, SavedPlace, SavedTrip, Stop } from "./data";
import {
  fetchLiveArrivals,
  fetchNearbyBuses,
  liveRouteCodes,
} from "./live";
import type { LiveArrival, LiveVehicle } from "./live";

type ModalType = "help" | "saved" | "details" | "place" | "alert" | null;
type ToastMessage = { message: string; id: number } | null;

function StopInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const exact = stops.some(
    (stop) => stop.name.toLowerCase() === value.toLowerCase(),
  );
  const matches = stops
    .filter(
      (stop) =>
        exact ||
        `${stop.name} ${stop.area}`.toLowerCase().includes(value.toLowerCase()),
    )
    .slice(0, 7);
  const choose = (stop: Stop) => {
    onChange(stop.name);
    setOpen(false);
    setHighlighted(-1);
  };
  return (
    <div className="stop-input-wrap">
      <label htmlFor={`stop-${label.toLowerCase()}`}>{label}</label>
      <input
        id={`stop-${label.toLowerCase()}`}
        value={value}
        placeholder={label === "From" ? "Your starting stop" : "Where to?"}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={`suggestions-${label}`}
        aria-autocomplete="list"
        onFocus={() => {
          setOpen(true);
          setHighlighted(-1);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(event) => {
          const nextValue = event.target.value;
          onChange(nextValue);
          setOpen(
            !stops.some(
              (stop) => stop.name.toLowerCase() === nextValue.toLowerCase(),
            ),
          );
          setHighlighted(-1);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setHighlighted((current) =>
              Math.min(matches.length - 1, current + 1),
            );
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlighted((current) => Math.max(0, current - 1));
          }
          if (event.key === "Enter" && open) {
            if (highlighted >= 0 && matches[highlighted]) {
              event.preventDefault();
              choose(matches[highlighted]);
            } else if (matches.length === 1 && !exact) {
              event.preventDefault();
              choose(matches[0]);
            } else {
              setOpen(false);
            }
          }
        }}
      />
      {open && (
        <div
          className="stop-suggestions"
          id={`suggestions-${label}`}
          role="listbox"
          aria-label={`${label} stops`}
        >
          {matches.length > 0 && (
            <div className="suggestions-label">
              <MapPin size={11} /> STOPS ON THIS CORRIDOR
            </div>
          )}
          {matches.length ? (
            matches.map((stop, index) => (
              <button
                type="button"
                key={stop.id}
                role="option"
                aria-selected={highlighted === index}
                className={highlighted === index ? "highlighted" : ""}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(stop)}
              >
                <span className="suggestion-icon">
                  <BusFront size={15} />
                </span>
                <span>
                  <strong>{stop.name}</strong>
                  <small>{stop.area}</small>
                </span>
                {stop.name === value && (
                  <Check size={15} className="suggestion-check" />
                )}
              </button>
            ))
          ) : (
            <div className="no-stops">
              No matching stop. Try Bellandur or Agara.
            </div>
          )}
          {matches.length > 0 && (
            <div className="suggestions-foot">
              Student demo · Silk Board–Marathahalli corridor
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Dialog({
  title,
  eyebrow,
  children,
  onClose,
  drawer = false,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const oldFocus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timeout = setTimeout(() => ref.current?.focus(), 20);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      if (event.key === "Tab" && ref.current) {
        const items = ref.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input, select, summary, [tabindex="0"]',
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === ref.current)
        ) {
          event.preventDefault();
          last?.focus();
        } else if (
          !event.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === ref.current)
        ) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = overflow;
      oldFocus?.focus();
    };
  }, []);
  return createPortal(
    <div
      className={`modal-backdrop ${drawer ? "drawer-backdrop" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`dialog-surface ${drawer ? "drawer-surface" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        ref={ref}
        tabIndex={-1}
      >
        <div className="dialog-header">
          <div>
            {eyebrow && <span className="dialog-eyebrow">{eyebrow}</span>}
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button
            className="icon-button dialog-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function directionMatches(expected: string, actual?: string) {
  if (!actual) return false;
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const expectedKey = normalize(expected);
  const actualKey = normalize(actual);
  if (expectedKey.includes("airport")) return actualKey.includes("airport") || actualKey.includes("kempegowda");
  if (expectedKey.includes("hebbal")) return actualKey.includes("hebbal");
  if (expectedKey.includes("silkboard")) return actualKey.includes("silkboard");
  return actualKey.includes(expectedKey) || expectedKey.includes(actualKey);
}

function RouteCard({
  bus,
  selected,
  arrival,
  onSelect,
}: {
  bus: BusRoute;
  selected: boolean;
  arrival?: LiveArrival;
  onSelect: () => void;
}) {
  return (
    <button
      className={`route-card ${selected ? "selected" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`BMTC route ${bus.id}, ${arrival ? `live arrival in ${arrival.in_min} minutes` : "no live arrival available"}`}
    >
      <div className="route-card-main">
        <span className={`route-number ${bus.ac ? "ac-route" : ""}`}>
          {bus.id}
        </span>
        <span className="route-direction">
          <strong>{arrival?.towards || "Live route service"}</strong>
          <small>BMTC · {arrival?.bus || "Waiting for live bus match"}</small>
        </span>
        <span className="route-eta">
          <strong>{arrival ? arrival.in_min : "—"}</strong>
          <span>{arrival ? "min" : "live"}</span>
        </span>
      </div>
      <div className="route-card-meta">
        <span className="crowd-label">
          <span className="freshness-dot" />
          {arrival ? "Live arrival prediction" : "No live arrival at this stop"}
        </span>
        <span>
          {arrival?.delay_min != null
            ? `${Math.abs(arrival.delay_min)} min ${arrival.delay_min > 0 ? "late" : arrival.delay_min < 0 ? "early" : "on time"}`
            : "GPS-backed feed"}
          {selected && (
            <span className="selected-route-check">
              <Check size={10} strokeWidth={3} />
            </span>
          )}
        </span>
      </div>
    </button>
  );
}

export default function App() {
  const [mode, setMode] = useState<"stops" | "route">("stops");
  const [fromText, setFromText] = useState(getStop(defaultJourney.from).name);
  const [toText, setToText] = useState(getStop(defaultJourney.to).name);
  const [journey, setJourney] = useState<Journey>(defaultJourney);
  const [routeQuery, setRouteQuery] = useState("");
  const [resultIds, setResultIds] = useState(buses.map((bus) => bus.id));
  const [selectedId, setSelectedId] = useState("500D");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [modal, setModal] = useState<ModalType>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(() =>
    loadStored("nammabus-trips-v1", []),
  );
  const [places, setPlaces] = useState<SavedPlace[]>(() =>
    loadStored("nammabus-places-v1", []),
  );
  const [placeKind, setPlaceKind] = useState<"Home" | "Work">("Home");
  const [placeSearch, setPlaceSearch] = useState("");
  const [focusStop, setFocusStop] = useState<Stop | null>(null);
  const [toast, setToast] = useState<ToastMessage>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [alertThreshold, setAlertThreshold] = useState(2);
  const [activeAlert, setActiveAlert] = useState<{
    route: string;
    threshold: number;
  } | null>(null);
  const [liveVehicles, setLiveVehicles] = useState<LiveVehicle[]>([]);
  const [liveFeedAge, setLiveFeedAge] = useState<number | null>(null);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<number | null>(null);
  const [liveArrivals, setLiveArrivals] = useState<Record<string, LiveArrival>>({});
  const [liveError, setLiveError] = useState("");
  const [refreshLiveKey, setRefreshLiveKey] = useState(0);
  const routeInputRef = useRef<HTMLInputElement>(null);
  const selected = buses.find((bus) => bus.id === selectedId) || buses[0];
  const tripInfo = getTripInfo(journey, selected);
  const from = getStop(journey.from);
  const to = getStop(journey.to);
  const tripKey = `${journey.from}-${journey.to}-${selectedId}`;
  const isSaved = savedTrips.some((trip) => trip.id === tripKey);
  const visibleBuses = buses
    .filter((bus) => resultIds.includes(bus.id))
    .sort((a, b) =>
      (liveArrivals[a.id]?.in_min ?? Number.POSITIVE_INFINITY) -
      (liveArrivals[b.id]?.in_min ?? Number.POSITIVE_INFINITY),
    );
  const notify = useCallback(
    (message: string) => setToast({ message, id: Date.now() }),
    [],
  );

  useEffect(() => {
    storeValue("nammabus-trips-v1", savedTrips);
  }, [savedTrips]);
  useEffect(() => {
    storeValue("nammabus-places-v1", places);
  }, [places]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const feed = await fetchNearbyBuses(controller.signal);
        if (!active) return;
        setLiveVehicles(feed.vehicles);
        setLiveFeedAge(feed.feedAge);
        setLiveUpdatedAt(Date.now());
        setLiveError("");
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
        setLiveVehicles([]);
        setLiveUpdatedAt(null);
        setLiveError("Live BMTC feed is unavailable right now. Showing the clearly labelled demo map instead.");
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refreshLiveKey]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const origin = getStop(journey.from);
    const refresh = async () => {
      const pairs = await Promise.all(
        Object.entries(liveRouteCodes).map(async ([routeId, apiRoute]) => {
          try {
            const arrivals = await fetchLiveArrivals(
              origin.liveQuery,
              apiRoute,
              controller.signal,
            );
            const routeInfo = buses.find((item) => item.id === routeId);
            const expected = routeInfo
              ? getTripInfo(journey, routeInfo).reverse
                ? routeInfo.reverseDestination
                : routeInfo.destination
              : "";
            const matching = arrivals.find((arrival) => directionMatches(expected, arrival.towards));
            return [routeId, matching] as const;
          } catch {
            return [routeId, undefined] as const;
          }
        }),
      );
      if (!active) return;
      const next: Record<string, LiveArrival> = {};
      for (const [routeId, arrival] of pairs) {
        if (arrival) next[routeId] = arrival;
      }
      setLiveArrivals(next);
    };
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [journey.from, journey.to, refreshLiveKey]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(
      () => setTick((current) => current + 1),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!activeAlert) return;
    const arrival = liveArrivals[activeAlert.route];
    if (arrival && arrival.in_min != null && arrival.in_min <= activeAlert.threshold) {
      notify(`Heads up! Live ${activeAlert.route} arrival is about ${arrival.in_min} min away.`);
      setActiveAlert(null);
    }
  }, [liveArrivals, activeAlert, notify]);

  const searchBuses = (event: FormEvent) => {
    event.preventDefault();
    setSearchError("");
    let nextJourney = journey;
    let matches = buses.map((bus) => bus.id);
    if (mode === "stops") {
      const start = stops.find(
        (stop) => stop.name.toLowerCase() === fromText.trim().toLowerCase(),
      );
      const finish = stops.find(
        (stop) => stop.name.toLowerCase() === toText.trim().toLowerCase(),
      );
      if (!start || !finish) {
        setSearchError("Choose a stop from the suggestions to get started.");
        return;
      }
      if (start.id === finish.id) {
        setSearchError("Choose a different destination. You’re already here!");
        return;
      }
      nextJourney = { from: start.id, to: finish.id };
    } else {
      if (!routeQuery.trim()) {
        setSearchError("Enter a route number, like 500D.");
        routeInputRef.current?.focus();
        return;
      }
      const query = routeQuery.toUpperCase().replace(/\s+/g, "");
      matches = buses
        .filter((bus) => bus.id.includes(query))
        .map((bus) => bus.id);
    }
    setSearching(true);
    window.setTimeout(() => {
      setJourney(nextJourney);
      setResultIds(matches);
      if (!matches.includes(selectedId) && matches.length)
        setSelectedId(matches[0]);
      setSearching(false);
      setTick(0);
      if (matches.length)
        notify(
          `${matches.length} ${matches.length === 1 ? "bus found" : "buses found"} for your journey.`,
        );
    }, 550);
  };

  const saveTrip = () => {
    if (isSaved) {
      setSavedTrips((current) => current.filter((trip) => trip.id !== tripKey));
      notify("Trip removed from your saved trips.");
    } else {
      setSavedTrips((current) => [
        ...current,
        {
          ...journey,
          id: tripKey,
          route: selectedId,
          name: `${from.name} to ${to.name}`,
        },
      ]);
      notify("Good route. Saved for next time!");
    }
  };

  const loadTrip = (trip: Journey & { route?: string }) => {
    setJourney({ from: trip.from, to: trip.to });
    setFromText(getStop(trip.from).name);
    setToText(getStop(trip.to).name);
    setMode("stops");
    setResultIds(buses.map((bus) => bus.id));
    if (trip.route) setSelectedId(trip.route);
    setTick(0);
    setModal(null);
    setSearchError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify("Your journey is ready. Let’s get moving.");
  };

  const exploreRoutes = () => {
    setMode("route");
    setSearchError("");
    setMobileMenu(false);
    setTimeout(() => routeInputRef.current?.focus(), 50);
  };
  const openPlace = (kind: "Home" | "Work") => {
    setPlaceKind(kind);
    setPlaceSearch("");
    setModal("place");
  };
  const selectPlace = (stop: Stop) => {
    setPlaces((current) => [
      ...current.filter((place) => place.label !== placeKind),
      { label: placeKind, stopId: stop.id },
    ]);
    setModal(null);
    notify(`${placeKind} saved as ${stop.name}.`);
  };
  const usePlace = (kind: "Home" | "Work") => {
    const place = places.find((item) => item.label === kind);
    if (!place) {
      openPlace(kind);
      return;
    }
    loadTrip({
      from: place.stopId === journey.from ? "silk-board" : journey.from,
      to:
        place.stopId === "silk-board" && journey.from === "silk-board"
          ? "marathahalli"
          : place.stopId,
    });
  };
  const selectedJourneyStops = getJourneyStops(journey);

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <a
            className="brand"
            href="#"
            aria-label="Namma Bus home"
            onClick={(event) => {
              event.preventDefault();
              setMode("stops");
              setModal(null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <span className="brand-mark">
              <BusFront size={24} strokeWidth={2} />
              <span className="brand-speed-line" />
            </span>
            <span className="brand-wordmark">
              namma<span>bus</span>
              <i>•</i>
            </span>
          </a>
          <nav
            className={`main-nav ${mobileMenu ? "mobile-open" : ""}`}
            aria-label="Main navigation"
          >
            <button
              className={mode === "stops" ? "active" : ""}
              onClick={() => {
                setMode("stops");
                setSearchError("");
                setMobileMenu(false);
              }}
            >
              <Compass size={17} />
              Plan a trip
            </button>
            <button
              className={mode === "route" ? "active" : ""}
              onClick={exploreRoutes}
            >
              <Route size={17} />
              Explore routes
            </button>
            <button
              onClick={() => {
                setModal("saved");
                setMobileMenu(false);
              }}
            >
              <Bookmark size={17} />
              Saved trips
              {savedTrips.length > 0 && (
                <span className="nav-count">{savedTrips.length}</span>
              )}
            </button>
          </nav>
          <div className="header-right">
            <div className="header-city">
              <span className="city-dot" />
              <span>Bengaluru</span>
              <span className="city-abbreviation">KA</span>
            </div>
            <span className="header-divider" />
            <button
              className="help-button"
              onClick={() => setModal("help")}
              aria-label="About NammaBus and data sources"
              title="About NammaBus and data sources"
            >
              <CircleHelp size={19} />
            </button>
            <button
              className="mobile-menu-button icon-button"
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label="Toggle navigation"
            >
              {mobileMenu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <section className="page-heading">
          <div>
            <div className="eyebrow">
              <span className="little-route-icon">
                <Navigation size={11} fill="currentColor" />
              </span>{" "}
              NAMMA CITY. NAMMA COMMUTE.
            </div>
            <h1>
              Less waiting. More Bengaluru<span>.</span>
            </h1>
            <p>Your next bus, without the guesswork. Let’s get you moving.</p>
          </div>
          <button className="demo-intro" onClick={() => setModal("help")}>
            <span className="demo-intro-icon">
              <Sparkles size={19} />
            </span>
            <span>
              <strong>{liveUpdatedAt && !liveError ? "Live BMTC positions connected" : "Connecting to live BMTC data"}</strong>
              <small>
                Community feed · ETA shown when available <ArrowUpRight size={12} />
              </small>
            </span>
          </button>
        </section>

        <div className="dashboard">
          <aside className="journey-sidebar">
            <section className="planner-card">
              <div className="planner-heading">
                <h2>Where are we headed?</h2>
                <Navigation size={18} className="planner-navigation" />
              </div>
              <div
                className="search-tabs"
                role="tablist"
                aria-label="Search mode"
              >
                <button
                  role="tab"
                  aria-selected={mode === "stops"}
                  className={mode === "stops" ? "active" : ""}
                  onClick={() => {
                    setMode("stops");
                    setSearchError("");
                  }}
                >
                  <MapPin size={14} />
                  By destination
                </button>
                <button
                  role="tab"
                  aria-selected={mode === "route"}
                  className={mode === "route" ? "active" : ""}
                  onClick={exploreRoutes}
                >
                  <BusFront size={14} />
                  By bus number
                </button>
              </div>
              <form onSubmit={searchBuses}>
                {mode === "stops" ? (
                  <div className="journey-fields">
                    <div className="field-route-dots">
                      <span className="from-dot" />
                      <span className="connecting-dots" />
                      <MapPin size={15} strokeWidth={2.3} />
                    </div>
                    <div className="field-stack">
                      <StopInput
                        label="From"
                        value={fromText}
                        onChange={setFromText}
                      />
                      <div className="field-separator" />
                      <StopInput
                        label="To"
                        value={toText}
                        onChange={setToText}
                      />
                    </div>
                    <button
                      className="swap-button"
                      type="button"
                      onClick={() => {
                        setFromText(toText);
                        setToText(fromText);
                        setSearchError("");
                      }}
                      aria-label="Swap origin and destination"
                      title="Swap stops"
                    >
                      <ArrowDownUp size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="route-search-fields">
                    <label htmlFor="route-search">BUS NUMBER</label>
                    <div className="route-search-input">
                      <Search size={17} />
                      <input
                        id="route-search"
                        ref={routeInputRef}
                        value={routeQuery}
                        onChange={(event) => setRouteQuery(event.target.value)}
                        placeholder="e.g. 500D, KIA-8"
                        autoComplete="off"
                      />
                    </div>
                    <div className="popular-routes">
                      <span>Try a route</span>
                      {buses.map((bus) => (
                        <button
                          type="button"
                          key={bus.id}
                          onClick={() => {
                            setRouteQuery(bus.id);
                            routeInputRef.current?.focus();
                          }}
                        >
                          {bus.id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {searchError && (
                  <p className="form-error" role="alert">
                    <Info size={13} />
                    {searchError}
                  </p>
                )}
                <button
                  type="submit"
                  className="primary-button search-button"
                  disabled={searching}
                >
                  {searching ? (
                    <LoaderCircle size={17} className="spin" />
                  ) : (
                    <Search size={17} />
                  )}
                  <span>{searching ? "Finding your ride…" : "Find buses"}</span>
                  {!searching && <ArrowRight size={17} />}
                </button>
              </form>
            </section>

            <section
              className="results-card"
              aria-label="Bus search results"
              aria-busy={searching}
            >
              <div className="results-heading">
                <h2>
                  Live departures{" "}
                  <span>{visibleBuses.length.toString().padStart(2, "0")}</span>
                </h2>
                <div className="sort-select">
                  <span className="live-sort-label">at {from.name}</span>
                </div>
              </div>
              <div className={`bus-results ${searching ? "is-searching" : ""}`}>
                {visibleBuses.length ? (
                  visibleBuses.map((bus) => (
                    <RouteCard
                      key={bus.id}
                      bus={bus}
                      selected={selectedId === bus.id}
                      arrival={liveArrivals[bus.id]}
                      onSelect={() => setSelectedId(bus.id)}
                    />
                  ))
                ) : (
                  <div className="empty-results">
                    <span>
                      <BusFront size={27} />
                    </span>
                    <h3>No tracked route matches that search.</h3>
                    <p>Try 500D, 500CA or KIA-8 on this starter corridor.</p>
                    <button
                      onClick={() => {
                        setResultIds(buses.map((bus) => bus.id));
                        setRouteQuery("");
                      }}
                    >
                      Show supported routes <ArrowRight size={13} />
                    </button>
                  </div>
                )}
              </div>
              <div className="results-freshness">
                <span>
                  <span className={`freshness-dot ${!liveUpdatedAt ? "paused" : ""}`} />
                  {liveUpdatedAt
                    ? `BMTC community feed · source ${liveFeedAge ?? "—"}s old`
                    : liveError || "Connecting to the live BMTC feed…"}
                </span>
                <button
                  onClick={() => setRefreshLiveKey((key) => key + 1)}
                  aria-label="Refresh live BMTC data"
                  title="Refresh live BMTC data"
                >
                  <RefreshCw size={13} />
                </button>
              </div>
            </section>
          </aside>

          <TransitMap
            selected={selected}
            journey={journey}
            liveVehicles={liveVehicles}
            liveMode={liveUpdatedAt !== null && !liveError}
            selectedArrival={liveArrivals[selectedId]}
            tick={tick}
            playing={playing}
            saved={isSaved}
            focusStop={focusStop}
            onSelect={setSelectedId}
            onPlay={() => setPlaying(!playing)}
            onSave={saveTrip}
            onDetails={() => setModal("details")}
            onNotify={notify}
          />
        </div>

        <section
          className="everyday-section"
          aria-label="Your saved places and commute"
        >
          <div className="everyday-intro">
            <h2>
              Your everyday,
              <br />
              one tap away.
            </h2>
            <p>Good routes deserve a shortcut.</p>
          </div>
          {(["Home", "Work"] as const).map((kind) => {
            const place = places.find((item) => item.label === kind);
            return (
              <div className={`place-card ${kind.toLowerCase()}`} key={kind}>
                <button className="place-main" onClick={() => usePlace(kind)}>
                  <span className="place-icon">
                    {kind === "Home" ? (
                      <House size={21} />
                    ) : (
                      <BriefcaseBusiness size={21} />
                    )}
                  </span>
                  <span>
                    <strong>{kind}</strong>
                    <small>
                      {place
                        ? getStop(place.stopId).name
                        : `Add your ${kind.toLowerCase()} stop`}
                    </small>
                  </span>
                  {place ? (
                    <ArrowRight size={16} className="place-action" />
                  ) : (
                    <Plus size={17} className="place-action" />
                  )}
                </button>
                {place && (
                  <button
                    className="edit-place"
                    onClick={() => openPlace(kind)}
                    aria-label={`Edit ${kind.toLowerCase()} stop`}
                  >
                    Edit
                  </button>
                )}
              </div>
            );
          })}
          <button
            className={`save-commute-card ${isSaved ? "saved" : ""}`}
            onClick={saveTrip}
          >
            <span className="save-commute-icon">
              {isSaved ? <CheckCheck size={22} /> : <Bookmark size={22} />}
            </span>
            <span>
              <strong>
                {isSaved ? "Your commute, saved." : "Same ride, most days?"}
              </strong>
              <small>
                {isSaved
                  ? "Find it in your saved trips"
                  : "Save this trip for next time"}
              </small>
            </span>
            <ArrowUpRight size={18} />
          </button>
        </section>

        <footer className="page-footer">
          <span>
            Made for Bengaluru. Made for the everyday.
            <Heart size={11} fill="currentColor" />
          </span>
          <span>
            Not affiliated with BMTC<span className="footer-dot">·</span>
            <button onClick={() => setModal("help")}>
              About this demo <ArrowUpRight size={11} />
            </button>
          </span>
        </footer>
      </main>

      {activeAlert && (
        <button
          className="active-reminder"
          onClick={() => {
            setSelectedId(activeAlert.route);
            setModal("alert");
          }}
        >
          <BellRing size={15} />
          {activeAlert.route} reminder on
          <span>{activeAlert.threshold} min</span>
        </button>
      )}

      {modal === "help" && (
        <Dialog
          title="Big city. A little less waiting."
          eyebrow="HELLO, BENGALURU"
          onClose={() => setModal(null)}
        >
          <div className="dialog-body help-content">
            <div className="help-illustration">
              <span className="help-route-start" />
              <span className="help-dashed-route" />
              <span className="help-bus">
                <BusFront size={37} strokeWidth={1.6} />
              </span>
              <span className="help-route-end">
                <MapPin size={22} />
              </span>
              <span className="help-sparkle one">✳</span>
              <span className="help-sparkle two">✦</span>
            </div>
            <p className="help-lead">
              Meet <strong>nammabus</strong> — a small idea for making your
              everyday Bengaluru commute a little more certain.
            </p>
            <div className="honesty-note">
              <Info size={19} />
              <div>
                <strong>Live data, with important limits.</strong>
                <p>
                  Bus positions and some arrival predictions come from a public community-maintained BMTC data mirror, not an official BMTC integration. The feed can be delayed or unavailable. Route coverage, fares and trip details are not fully verified; check BMTC’s official channels before relying on a journey.
                </p>
              </div>
            </div>
            <div className="help-faq">
              <details open>
                <summary>
                  What can I try?
                  <Plus size={15} />
                </summary>
                <p>
                  Search the starter routes, view recent BMTC GPS positions near the Silk Board–Marathahalli corridor, check live arrivals at your selected stop when available, save a journey, and set an in-app reminder.
                </p>
              </details>
              <details>
                <summary>
                  How does the tracking work?
                  <Plus size={15} />
                </summary>
                <p>
                  Recent vehicle locations and live arrival predictions are fetched from a public, community-maintained BMTC data mirror. The app refreshes GPS about every 30 seconds and arrival predictions about every minute. It is not an official BMTC service, and it does not yet train its own ETA model.
                </p>
              </details>
              <details>
                <summary>
                  Where is my data stored?
                  <Plus size={15} />
                </summary>
                <p>
                  Saved trips and places stay in this browser’s local storage.
                  No account, location permission or personal data is needed. Reminders are in-app only and work while this page is open.
                </p>
              </details>
            </div>
            <button
              className="primary-button full-width"
              onClick={() => setModal(null)}
            >
              Let’s find a bus <ArrowRight size={17} />
            </button>
            <div className="help-footnote">
              <ShieldCheck size={13} />
              No sign-up. No tracking. Just your next move.
            </div>
          </div>
        </Dialog>
      )}

      {modal === "saved" && (
        <Dialog
          title="Your saved trips"
          eyebrow="LESS TYPING. MORE GOING."
          onClose={() => setModal(null)}
          drawer
        >
          <div className="dialog-body saved-content">
            <p className="drawer-description">
              Your familiar routes, ready whenever you are.
            </p>
            {savedTrips.length ? (
              <div className="saved-list">
                {savedTrips.map((trip) => (
                  <article className="saved-trip-card" key={trip.id}>
                    <div className="saved-trip-top">
                      <span className="saved-route-badge">
                        <BusFront size={13} />
                        {trip.route}
                      </span>
                      <span className="saved-trip-label">SAVED COMMUTE</span>
                      <button
                        className="icon-button"
                        onClick={() => {
                          setSavedTrips((current) =>
                            current.filter((item) => item.id !== trip.id),
                          );
                          notify("Saved trip removed.");
                        }}
                        aria-label={`Remove ${trip.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <button
                      className="load-saved-trip"
                      onClick={() => loadTrip(trip)}
                    >
                      <strong>{getStop(trip.from).name}</strong>
                      <span className="saved-trip-connection">
                        <span />
                        <span />
                        <span />
                      </span>
                      <strong>{getStop(trip.to).name}</strong>
                      <span className="load-trip-bottom">
                        Find my next bus <ArrowRight size={16} />
                      </span>
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="saved-empty">
                <span className="saved-empty-icon">
                  <Bookmark size={34} strokeWidth={1.4} />
                  <span className="saved-empty-sparkle">✦</span>
                </span>
                <h3>Good routes are worth keeping.</h3>
                <p>
                  Tap the bookmark on a route to save it here. Your next commute
                  will thank you.
                </p>
                <button
                  className="primary-button"
                  onClick={() => {
                    saveTrip();
                    setModal("saved");
                  }}
                >
                  <Bookmark size={16} />
                  Save this journey
                </button>
              </div>
            )}
            <div className="local-storage-note">
              <ShieldCheck size={16} />
              <p>
                Just on your device.
                <br />
                <span>Your saved trips stay in this browser.</span>
              </p>
            </div>
          </div>
        </Dialog>
      )}

      {modal === "details" && (
        <Dialog
          title="A good look at your route"
          eyebrow="YOUR JOURNEY, STOP BY STOP"
          onClose={() => setModal(null)}
          drawer
        >
          <div className="route-detail-body">
            <div className="detail-route-heading">
              <span className="detail-route-number">
                <BusFront size={20} />
                {selected.id}
              </span>
              <span>
                <strong>
                  Towards {liveArrivals[selectedId]?.towards || (tripInfo.reverse ? selected.reverseDestination : selected.destination)}
                </strong>
                <small>BMTC · community live feed</small>
              </span>
              <button
                className={`icon-button ${isSaved ? "orange-text" : ""}`}
                onClick={saveTrip}
                aria-label={isSaved ? "Unsave trip" : "Save trip"}
              >
                <Bookmark size={20} fill={isSaved ? "currentColor" : "none"} />
              </button>
            </div>
            <div className="detail-arrival">
              <div>
                <span className="detail-arrival-label">
                  <span className="tiny-green-dot" /> YOUR NEXT BUS
                </span>
                <strong>
                  {liveArrivals[selectedId]?.in_min ?? "—"} <span>{liveArrivals[selectedId] ? "min away" : "ETA unavailable"}</span>
                </strong>
                <small>
                  <Armchair size={13} />
                  {liveArrivals[selectedId]?.bus || "No matching live bus"}
                </small>
              </div>
              <span className="sample-tag">{liveArrivals[selectedId] ? "LIVE ETA" : "NO LIVE ETA"}</span>
            </div>
            <div className="detail-stats">
              <div>
                <Clock3 size={17} />
                <strong>{liveArrivals[selectedId]?.in_min ?? "—"}{liveArrivals[selectedId] ? " min" : ""}</strong>
                <small>live ETA</small>
              </div>
              <div>
                <Ticket size={17} />
                <strong>—</strong>
                <small>fare not verified</small>
              </div>
              <div>
                <Route size={17} />
                <strong>{selectedJourneyStops.length} stops</strong>
                <small>in this corridor view</small>
              </div>
            </div>
            <div className="timeline-heading">
              <h3>Your stops</h3>
              <span>Tap a stop to see it on the map</span>
            </div>
            <ol className="stop-timeline">
              {selectedJourneyStops.map((stop, index) => (
                <li
                  key={stop.id}
                  className={`${index === 0 ? "boarding-stop" : ""} ${index === selectedJourneyStops.length - 1 ? "alighting-stop" : ""}`}
                >
                  <span className="timeline-node">
                    {index === 0 ? (
                      <Navigation size={11} />
                    ) : index === selectedJourneyStops.length - 1 ? (
                      <Flag size={10} fill="currentColor" />
                    ) : null}
                  </span>
                  <button
                    onClick={() => {
                      setFocusStop({ ...stop });
                      setModal(null);
                    }}
                  >
                    <span>
                      <strong>{stop.name}</strong>
                      <small>
                        {index === 0
                          ? "Board here"
                          : index === selectedJourneyStops.length - 1
                            ? "You’ve arrived"
                            : stop.area}
                      </small>
                    </span>
                    <span className="stop-time">
                      {index === 0 ? liveArrivals[selectedId]?.in_min ?? "—" : "—"}
                      <small>{index === 0 && liveArrivals[selectedId] ? "min" : "ETA"}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="detail-disclaimer">
              <Info size={14} />
              <span>Community-sourced live data; not an official BMTC service. Verify trip details before travel.</span>
            </div>
            <div className="vehicle-info">
              <BusFront size={17} />
              <span>Live vehicle</span>
              <strong>{liveArrivals[selectedId]?.bus || "Not available"}</strong>
            </div>
          </div>
          <div className="drawer-bottom">
            <button
              className="primary-button full-width"
              onClick={() => {
                if (activeAlert?.route === selectedId) {
                  setActiveAlert(null);
                  notify("Arrival reminder turned off.");
                } else setModal("alert");
              }}
            >
              {activeAlert?.route === selectedId ? (
                <Check size={17} />
              ) : (
                <Bell size={17} />
              )}
              {activeAlert?.route === selectedId
                ? `Reminder on · ${activeAlert.threshold} min before`
                : "Remind me before it arrives"}
              <ChevronRight size={16} />
            </button>
            <span>In-app reminders depend on live predictions and only work while this page is open.</span>
          </div>
        </Dialog>
      )}

      {modal === "place" && (
        <Dialog
          title={`Where’s ${placeKind.toLowerCase()}?`}
          eyebrow="MAKE IT YOUR EVERYDAY"
          onClose={() => setModal(null)}
        >
          <div className="dialog-body">
            <p className="place-modal-description">
              Choose your nearest bus stop. Next time, you’re just one tap away.
            </p>
            <div className="place-search">
              <Search size={17} />
              <input
                autoFocus
                value={placeSearch}
                onChange={(event) => setPlaceSearch(event.target.value)}
                placeholder="Search a stop on this corridor"
                aria-label="Search a stop to save"
              />
            </div>
            <div className="place-options">
              {stops
                .filter((stop) =>
                  `${stop.name} ${stop.area}`
                    .toLowerCase()
                    .includes(placeSearch.toLowerCase()),
                )
                .map((stop) => (
                  <button key={stop.id} onClick={() => selectPlace(stop)}>
                    <span className="suggestion-icon">
                      <MapPin size={17} />
                    </span>
                    <span>
                      <strong>{stop.name}</strong>
                      <small>{stop.area}</small>
                    </span>
                    {places.some(
                      (place) =>
                        place.label === placeKind && place.stopId === stop.id,
                    ) ? (
                      <Check size={17} className="orange-text" />
                    ) : (
                      <Plus size={16} />
                    )}
                  </button>
                ))}
            </div>
            <div className="place-coverage">
              <Route size={13} />
              Demo coverage: Silk Board to Marathahalli
            </div>
          </div>
        </Dialog>
      )}

      {modal === "alert" && (
        <Dialog
          title="We’ll give you a little heads-up."
          eyebrow="ONE LESS THING TO WATCH"
          onClose={() => setModal(null)}
        >
          <div className="dialog-body alert-content">
            <span className="alert-illustration">
              <BellRing size={34} strokeWidth={1.6} />
            </span>
            <p>
              Get an in-app reminder when your <strong>{selected.id}</strong>{" "}
              bus is approaching <strong>{from.name}</strong>.
            </p>
            <label className="reminder-label">REMIND ME WHEN IT’S</label>
            <div className="reminder-options">
              {[2, 5, 10].map((minutes) => (
                <button
                  key={minutes}
                  className={alertThreshold === minutes ? "active" : ""}
                  onClick={() => setAlertThreshold(minutes)}
                >
                  <strong>{minutes}</strong>
                  <span>min away</span>
                  {alertThreshold === minutes && (
                    <span className="reminder-check">
                      <Check size={10} />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="reminder-note">
              <Info size={16} />
              <span>
                This reminder triggers only when the community feed reports a live ETA at or below your threshold. Keep this page open; no system notification is sent.
              </span>
            </div>
            <button
              className="primary-button full-width"
              onClick={() => {
                setActiveAlert({
                  route: selectedId,
                  threshold: alertThreshold,
                });
                setModal(null);
                notify(
                  `Live arrival reminder set for ${selectedId}. Keep this page open.`, 
                );
              }}
            >
              <Bell size={16} />
              Set my reminder
              <ArrowRight size={17} />
            </button>
            {activeAlert && (
              <button
                className="cancel-reminder"
                onClick={() => {
                  setActiveAlert(null);
                  setModal(null);
                  notify("Arrival reminder turned off.");
                }}
              >
                Turn off current reminder
              </button>
            )}
          </div>
        </Dialog>
      )}

      {toast && (
        <div className="toast-message" key={toast.id} role="status">
          <span className="toast-check">
            <Check size={15} />
          </span>
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss message">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
