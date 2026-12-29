"use client";

import { useEffect, useEffectEvent } from "react";
import { useMap, MapControl, ControlPosition } from "@vis.gl/react-google-maps";
import { Search } from "lucide-react";
import { distanceMeters } from "@/lib/map/distance";
import { PILL_BUTTON_BASE } from "@/lib/pill-button";

const DRAG_THRESHOLD_METERS = 400;

export default function SearchAreaButton({
  searchCenter,
  pendingCenter,
  onMapMoved,
  onSearchHere,
}: {
  searchCenter: { lat: number; lng: number };
  pendingCenter: { lat: number; lng: number } | null;
  onMapMoved: (center: { lat: number; lng: number }) => void;
  onSearchHere: (center: { lat: number; lng: number }) => void;
}) {
  const map = useMap();

  const handleDragEnd = useEffectEvent(() => {
    const c = map?.getCenter();
    if (!c) return;
    onMapMoved({ lat: c.lat(), lng: c.lng() });
  });

  useEffect(() => {
    if (!map) return;
    const listener = map.addListener("dragend", handleDragEnd);
    return () => listener.remove();
  }, [map]);

  const visible =
    pendingCenter !== null && distanceMeters(searchCenter, pendingCenter) > DRAG_THRESHOLD_METERS;

  if (!visible || !pendingCenter) return null;

  return (
    <MapControl position={ControlPosition.TOP_CENTER}>
      <button
        onClick={() => onSearchHere(pendingCenter)}
        className={`${PILL_BUTTON_BASE} mt-3`}
      >
        <Search className="w-3.5 h-3.5" />
        搜尋這個區域
      </button>
    </MapControl>
  );
}
