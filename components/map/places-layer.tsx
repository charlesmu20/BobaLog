"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Navigation } from "lucide-react";
import {
  AdvancedMarker,
  useAdvancedMarkerRef,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { matchBrand } from "@/lib/map/matchBrand";
import { distanceMeters } from "@/lib/map/distance";
import { isCurrentlyOpen, getTodayHoursLabel } from "@/lib/map/openingHours";
import type { BrandSummary } from "@/lib/brands";
import type { RawPlace, PlaceResult, MapFilters } from "@/lib/map/mapTypes";
import OpenStatusBadge from "@/components/map/open-status-badge";

const SEARCH_RADIUS_METERS = 1500;
const SEARCH_EXPANDED_RADIUS_METERS = 15000; // 有打字搜尋店名時用這個,範圍放大到涵蓋大台北

const PLACES_CACHE_TTL_MS = 3 * 60 * 1000;
const placesCache = new Map<string, { places: RawPlace[]; fetchedAt: number }>();

function roundCoord(n: number): string {
  return n.toFixed(3);
}

function buildPlacesCacheKey(center: { lat: number; lng: number }, query: string, radius: number): string {
  return `${roundCoord(center.lat)}_${roundCoord(center.lng)}_${radius}_${query}`;
}

function boundsFromRadius(center: { lat: number; lng: number }, radiusMeters: number) {
  const latDelta = radiusMeters / 111320;
  const lngDelta = radiusMeters / (111320 * Math.cos((center.lat * Math.PI) / 180));
  return {
    north: center.lat + latDelta,
    south: center.lat - latDelta,
    east: center.lng + lngDelta,
    west: center.lng - lngDelta,
  };
}

export default function PlacesLayer({
  center,
  brands,
  searchQuery,
  filters,
  onResults,
  selectedId,
  onSelect,
}: {
  center: { lat: number; lng: number };
  brands: BrandSummary[];
  searchQuery: string;
  filters: MapFilters;
  onResults: (places: PlaceResult[]) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary("places");
  const [rawPlaces, setRawPlaces] = useState<RawPlace[]>([]);

  useEffect(() => {
    if (!map || !placesLib) return;
    
    let cancelled = false;

    (async () => {
      try {
        const query = searchQuery.trim();
        const isSearching = query.length > 0;
        const radius = isSearching ? SEARCH_EXPANDED_RADIUS_METERS : SEARCH_RADIUS_METERS;

        const cacheKey = buildPlacesCacheKey(center, query, radius);
        const cached = placesCache.get(cacheKey);
        if (cached && Date.now() - cached.fetchedAt < PLACES_CACHE_TTL_MS) {
          setRawPlaces(cached.places);
          if (isSearching && cached.places.length > 0) {
            onSelect(cached.places[0].id);
          }
          return;
        }

        const { places: results } = await placesLib.Place.searchByText({
          textQuery: isSearching ? `${query} 手搖飲料店` : "手搖飲料店",
          fields: ["displayName", "location", "businessStatus", "regularOpeningHours"],
          ...(isSearching
            ? { locationRestriction: boundsFromRadius(center, radius) }
            : { locationBias: { center, radius } }),
          maxResultCount: 20,
          language: "zh-TW",
          rankPreference: "DISTANCE",
        });

        if (cancelled) return;
        const mapped: RawPlace[] = results
          .filter((r: google.maps.places.Place) => r.location)
          .map((r: google.maps.places.Place) => {
            const loc = { lat: r.location!.lat(), lng: r.location!.lng() };
            return {
              id: r.id,
              name: r.displayName ?? "未知店家",
              location: loc,
              isClosed:
                r.businessStatus === "CLOSED_PERMANENTLY" ||
                r.businessStatus === "CLOSED_TEMPORARILY",
              isOpenNow: isCurrentlyOpen(r.regularOpeningHours?.periods),
              todayHours: getTodayHoursLabel(r.regularOpeningHours?.weekdayDescriptions),
              distance: distanceMeters(center, loc),
            };
          })
          .filter((p) => p.distance <= radius * 1.5)
          .filter((p) => !isSearching || p.name.toLowerCase().includes(query.toLowerCase()))
          .sort((a, b) => a.distance - b.distance);

        placesCache.set(cacheKey, { places: mapped, fetchedAt: Date.now() });
        setRawPlaces(mapped);

        if (isSearching && mapped.length > 0) {
          onSelect(mapped[0].id);
        }
      } catch (err) {
        console.error("搜尋附近店家失敗", err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, placesLib, center.lat, center.lng, searchQuery]);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const places: PlaceResult[] = useMemo(() => {
    return rawPlaces.map((p) => ({ ...p, brand: matchBrand(p.name, brands) }));
  }, [rawPlaces, brands]);

  const visiblePlaces = useMemo(() => {
    return places.filter((p) => {
      if (filters.onlyOpen && p.isOpenNow !== true) return false;
      if (filters.onlyWithBrand && !p.brand) return false;
      return true;
    });
  }, [places, filters]);

  useEffect(() => {
    onResults(visiblePlaces);
  }, [visiblePlaces, onResults]);

  useEffect(() => {
    if (!map || !selectedId) return;
    const target = visiblePlaces.find((p) => p.id === selectedId);
    if (!target) return;
    map.panTo(target.location);
  }, [map, selectedId, visiblePlaces]);

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener("click", () => onSelect(""));
    return () => listener.remove();
  }, [map, onSelect]);

  return (
    <>
      {visiblePlaces.map((place) => (
        <PlaceMarker
          key={place.id}
          place={place}
          isSelected={selectedId === place.id}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

function PlaceMarker({
  place,
  isSelected,
  onSelect,
}: {
  place: PlaceResult;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const size = place.brand ? 36 : 28;

  return (
    <>
      <AdvancedMarker ref={markerRef} position={place.location} onClick={() => onSelect(place.id)}>
        <div
          className={`relative rounded-full overflow-hidden border-2 border-[#3C332B] shadow-md cursor-pointer transition-transform duration-150 ease-out hover:scale-110 ${
            isSelected ? "scale-110 ring-2 ring-[#C9732F]" : ""
          }`}
          style={{ width: size, height: size }}
        >
          {place.brand ? (
            <Image src={place.brand.icon} alt={place.brand.name} fill sizes={`${size}px`} className="object-cover" />
          ) : (
            <div className="w-full h-full bg-[#A8A29E]" />
          )}
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} headerDisabled onCloseClick={() => onSelect("")}>
          <div
            className="min-[760px]:w-[210px]"
            style={{
              fontSize: 12,
              color: "#4A3424",
              maxWidth: 210,
              position: "relative",
              paddingRight: 16,
              boxSizing: "border-box",
              animation: "infowindow-pop 0.18s ease-out",
            }}
          >
            <button
              onClick={() => onSelect("")}
              aria-label="關閉"
              style={{
                position: "absolute",
                top: -2,
                right: 0,
                border: "none",
                background: "transparent",
                padding: 2,
                cursor: "pointer",
                fontSize: 13,
                lineHeight: 1,
                color: "#8A7A63",
              }}
            >
              ✕
            </button>
            <p style={{ fontWeight: 500, margin: 0 }}>{place.name}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "3px 0" }}>
              <span style={{ color: "#8A7A63" }}>{place.distance}m</span>
              <OpenStatusBadge isClosed={place.isClosed} isOpenNow={place.isOpenNow} />
            </div>
            {place.todayHours && (
              <p style={{ color: "#8A7A63", margin: "0 0 6px" }}>{place.todayHours}</p>
            )}
            <div style={{ display: "flex", alignItems: "center", marginTop: 2, marginRight: -16 }}>
              {place.brand ? (
                <Link href={`/brand/${place.brand.slug}`} style={{ color: "#C9732F", fontSize: 11 }}>
                  查看菜單 →
                </Link>
              ) : (
                <span style={{ color: "#8A7A63", fontSize: 11 }}>此店家尚未收錄菜單</span>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${place.location.lat},${place.location.lng}&destination_place_id=${place.id}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="開始導航"
                title="開始導航"
                style={{
                  marginLeft: "auto",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 22,
                  height: 22,
                  borderRadius: 9999,
                  backgroundColor: "#FAEEDA",
                  color: "#C9732F",
                  flexShrink: 0,
                }}
              >
                <Navigation style={{ width: 12, height: 12 }} />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}
