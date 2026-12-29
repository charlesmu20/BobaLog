
import type { Firestore } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";

export const PLACES_API_KEY = defineSecret("PLACES_API_KEY");

export type NearbyPlace = {
  name: string;
  lat: number;
  lng: number;
};

const PLACES_CACHE_COLLECTION = "placesCache";
const PLACES_CACHE_TTL_MS = 30 * 60 * 1000;

function hashToSafeId(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function roundCoord(n: number): string {
  return n.toFixed(3);
}

async function readPlacesCache<T>(db: Firestore, docId: string): Promise<{ hit: true; data: T } | { hit: false }> {
  try {
    const snap = await db.collection(PLACES_CACHE_COLLECTION).doc(docId).get();
    const cached = snap.data() as { data: T; fetchedAt: number } | undefined;
    if (cached && Date.now() - cached.fetchedAt < PLACES_CACHE_TTL_MS) {
      return { hit: true, data: cached.data };
    }
  } catch (err) {
    console.error(`[Places快取]讀取失敗(${docId}),改成重新呼叫API`, err);
  }
  return { hit: false };
}

async function writePlacesCache<T>(db: Firestore, docId: string, data: T): Promise<void> {
  try {
    await db.collection(PLACES_CACHE_COLLECTION).doc(docId).set({ data, fetchedAt: Date.now() });
  } catch (err) {
    console.error(`[Places快取]寫入失敗(${docId})`, err);
  }
}

async function callPlacesTextSearch(apiKey: string, body: object, fieldMask: string): Promise<unknown> {
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": fieldMask,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Places API回傳錯誤(${response.status}): ${errorText}`);
  }

  return response.json();
}

export async function searchNearbyBobaShops(
  db: Firestore,
  apiKey: string,
  center: { lat: number; lng: number },
  radiusMeters: number
): Promise<NearbyPlace[]> {
  const cacheKey = `nearby_${roundCoord(center.lat)}_${roundCoord(center.lng)}`;
  const cached = await readPlacesCache<NearbyPlace[]>(db, cacheKey);
  if (cached.hit) return cached.data;

  const data = (await callPlacesTextSearch(
    apiKey,
    {
      textQuery: "手搖飲料店",
      languageCode: "zh-TW",
      locationBias: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: radiusMeters,
        },
      },
      maxResultCount: 20,
      rankPreference: "DISTANCE",
    },
    "places.displayName,places.location"
  )) as {
    places?: {
      displayName?: { text?: string };
      location?: { latitude?: number; longitude?: number };
    }[];
  };

  const places = (data.places ?? [])
    .filter(
      (p) =>
        !!p.displayName?.text &&
        p.location?.latitude != null &&
        p.location?.longitude != null
    )
    .map((p) => ({
      name: p.displayName!.text!,
      lat: p.location!.latitude!,
      lng: p.location!.longitude!,
    }));

  await writePlacesCache(db, cacheKey, places);
  return places;
}

export async function resolveLocationName(
  db: Firestore,
  apiKey: string,
  locationName: string
): Promise<{ lat: number; lng: number } | null> {
  const cacheKey = `location_${hashToSafeId(locationName.trim())}`;
  const cached = await readPlacesCache<{ lat: number; lng: number } | null>(db, cacheKey);
  if (cached.hit) {
    return cached.data;
  }

  const data = (await callPlacesTextSearch(
    apiKey,
    { textQuery: locationName, languageCode: "zh-TW", maxResultCount: 1 },
    "places.location"
  )) as {
    places?: { location?: { latitude?: number; longitude?: number } }[];
  };

  const place = data.places?.[0];
  const resolved =
    place?.location?.latitude == null || place?.location?.longitude == null
      ? null
      : { lat: place.location.latitude, lng: place.location.longitude };

  await writePlacesCache(db, cacheKey, resolved);
  return resolved;
}
