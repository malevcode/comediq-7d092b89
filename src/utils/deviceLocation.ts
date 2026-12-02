import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

/**
 * Why a reading failed, when the caller needs to say something more specific
 * than the message. 1 is "the browser or the OS said no", which is the one
 * worth its own copy: nothing the page does will fix it until they turn
 * location back on for the site.
 */
export class LocationError extends Error {
  constructor(message: string, readonly code: number | null = null) {
    super(message);
    this.name = "LocationError";
  }
}

/** True when the person (or their browser) refused to share a location. */
export function isLocationDenied(error: unknown): boolean {
  return error instanceof LocationError && error.code === 1;
}

/** One GPS reading, in the only shape the rest of the app cares about. */
export type LocationReading = {
  latitude: number;
  longitude: number;
  /** How much error the device admits to, in metres. Null when it will not say. */
  accuracy: number | null;
};

const FRIENDLY_ERRORS: Record<number, string> = {
  1: "Location permission denied. Comediq needs it to prove you were at the mic.",
  2: "Could not get a location fix. Step outside and try again.",
  3: "Location request timed out. Try again.",
};

const OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  // A fresh fix matters for a check-in, so accept nothing older than a minute.
  maximumAge: 60000,
};

/**
 * Reads one high-accuracy GPS fix.
 *
 * Inside the native iOS or Android shell this goes through Capacitor, which asks
 * for the OS permission properly. In a plain browser it falls back to the web
 * geolocation API. Both paths return the same shape and throw errors worth
 * showing a human.
 */
export async function readPreciseLocation(): Promise<LocationReading> {
  const mocked = devMockLocation();
  if (mocked) return mocked;
  if (Capacitor.isNativePlatform()) {
    return readNativeLocation();
  }
  return readWebLocation();
}

/**
 * A fixed reading for testing the check-in flow without standing in the room.
 *
 * Only in a dev build, and only when someone sets it by hand:
 *   localStorage.setItem("comediq.devLocation", "40.6632,-73.9911")
 *
 * This cannot loosen a real check-in. check_in_mic measures the distance on the
 * server from whatever coordinates it is handed, so a made-up pair that is not
 * at the venue comes back "too far" exactly like a real one would.
 */
function devMockLocation(): LocationReading | null {
  if (!import.meta.env?.DEV) return null;
  try {
    const raw = window.localStorage.getItem("comediq.devLocation");
    if (!raw) return null;
    const [lat, lng] = raw.split(",").map((part) => Number(part.trim()));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { latitude: lat, longitude: lng, accuracy: 10 };
  } catch {
    return null;
  }
}

async function readNativeLocation(): Promise<LocationReading> {
  const status = await Geolocation.checkPermissions();

  if (status.location !== "granted") {
    const requested = await Geolocation.requestPermissions({
      permissions: ["location"],
    });
    if (requested.location !== "granted") {
      throw new LocationError(FRIENDLY_ERRORS[1], 1);
    }
  }

  try {
    const position = await Geolocation.getCurrentPosition(OPTIONS);
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy ?? null,
    };
  } catch (error: any) {
    throw new LocationError(FRIENDLY_ERRORS[2] + (error?.message ? ` (${error.message})` : ""), 2);
  }
}

function readWebLocation(): Promise<LocationReading> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new LocationError("This device cannot share its location."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
        }),
      (error) =>
        reject(
          new LocationError(
            FRIENDLY_ERRORS[error.code] ?? "Could not get your location.",
            error.code ?? null
          )
        ),
      OPTIONS
    );
  });
}
