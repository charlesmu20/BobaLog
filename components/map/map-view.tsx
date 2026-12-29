"use client";

import { useState, useEffect, useCallback } from "react";
import { APIProvider, Map } from "@vis.gl/react-google-maps";
import { Loader2 } from "lucide-react";
import { useBrandSummaries } from "@/lib/hooks/useBrandSummaries";
import type { PlaceResult, MapFilters } from "@/lib/map/mapTypes";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import PlacesLayer from "@/components/map/places-layer";
import MapSidebar from "@/components/map/map-sidebar";
import MyLocationControl from "@/components/map/my-location-control";
import SearchAreaButton from "@/components/map/search-area-button";

const DEFAULT_CENTER = { lat: 25.033, lng: 121.5654 }; // 定位失敗時的備用位置:台北車站
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID as string; // 圓形pin用AdvancedMarker,一定要有Map ID

export default function MapView() {
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCenter(DEFAULT_CENTER);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setCenter({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => setCenter(DEFAULT_CENTER)
    );
  }, []);

  return (
    <div className={`${STICKER_CARD_BASE} h-[520px] w-full overflow-hidden shadow-[6px_6px_0_0_#3C332B] min-[760px]:h-[600px]`}>
      {!center ? (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY as string}>
          <MapWithSidebar center={center} />
        </APIProvider>
      )}
    </div>
  );
}

function MapWithSidebar({ center }: { center: { lat: number; lng: number } }) {
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [searchCenter, setSearchCenter] = useState(center);
  const [pendingCenter, setPendingCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<MapFilters>({ onlyOpen: false, onlyWithBrand: false });
  const { brands } = useBrandSummaries();

  const [isListOpen, setIsListOpen] = useState(false);

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    setIsListOpen(false);
  }, []);

  return (
    <div className="flex flex-col h-full min-h-0 min-[760px]:flex-row">
      <MapSidebar
        places={places}
        selectedId={selectedId}
        onSelect={handleSelect}
        searchQuery={searchQuery}
        onSearch={setSearchQuery}
        filters={filters}
        onFiltersChange={setFilters}
        isOpen={isListOpen}
        onToggle={() => setIsListOpen((v) => !v)}
      />

      <div className="flex-1 min-h-0">
        <Map
          mapId={MAP_ID}
          defaultCenter={center}
          defaultZoom={16}
          style={{ width: "100%", height: "100%" }}
          gestureHandling="greedy"
          disableDefaultUI={false}
          mapTypeControl={false}
          rotateControl={false}
          streetViewControl={false}
          fullscreenControl={false}
        >
          <PlacesLayer
            center={searchCenter}
            brands={brands}
            searchQuery={searchQuery}
            filters={filters}
            onResults={setPlaces}
            selectedId={selectedId}
            onSelect={handleSelect}
          />
          <MyLocationControl center={center} onRecenter={() => setPendingCenter(center)} />
          <SearchAreaButton
            searchCenter={searchCenter}
            pendingCenter={pendingCenter}
            onMapMoved={setPendingCenter}
            onSearchHere={(c) => {
              setSearchCenter(c);
              setPendingCenter(null);
            }}
          />
        </Map>
      </div>
    </div>
  );
}
