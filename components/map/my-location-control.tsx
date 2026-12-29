"use client";

import { useEffect } from "react";
import { AdvancedMarker, MapControl, ControlPosition, useMap } from "@vis.gl/react-google-maps";
import { LocateFixed } from "lucide-react";
import { NAV_ICON_BUTTON_BASE } from "@/lib/nav-icon-button";

export default function MyLocationControl({
  center,
  onRecenter,
}: {
  center: { lat: number; lng: number };
  onRecenter?: () => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setOptions({ fullscreenControl: false });
  }, [map]);

  return (
    <>
      <AdvancedMarker position={center}>
        <div
          style={{
            width: 18,
            height: 18,
            borderRadius: "50%",
            backgroundColor: "#4285F4",
            border: "3px solid white",
            boxShadow: "0 0 0 1px rgba(0,0,0,0.15), 0 2px 4px rgba(0,0,0,0.3)",
          }}
        />
      </AdvancedMarker>

      <MapControl position={ControlPosition.RIGHT_BOTTOM}>
        <button
          onClick={() => {
            if (!map) return;
            map.panTo(center);
            map.setZoom(16);
            onRecenter?.();
          }}
          className={`${NAV_ICON_BUTTON_BASE} m-2 shadow-[2px_2px_0_0_#3C332B] hover:bg-[#F6EFE4] hover:shadow-[1px_1px_0_0_#3C332B] hover:translate-x-px hover:translate-y-px`}
          aria-label="回到我的位置"
        >
          <LocateFixed className="w-5 h-5 text-[#4A3424]" />
        </button>
      </MapControl>
    </>
  );
}
