"use client";

import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  ZoomControl,
  Rectangle,
  Polygon,
  Polyline,
  CircleMarker,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "./ui/boardui/button";
import { useState, useEffect, useRef } from "react";
import L from "leaflet";
import { useAppStore } from "@/store";
import { RiAddLine, RiLoader4Line, RiNavigationLine } from "@remixicon/react";

const customIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const baseIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const draftPinIcon = L.divIcon({
  className: "field-pin",
  html: "<span></span>",
  iconSize: [34, 44],
  iconAnchor: [17, 44],
});

interface MapProps {
  onLocationSelect: (lat: number, lng: number) => void;
  radius?: number;
  mapCenter?: { lat: number; lng: number } | null;
  selectedLocation?: { lat: number; lng: number } | null;
}

function LocationMarker({ onLocationSelect, radius = 25, selectedLocation }: MapProps) {
  const {
    isPlottingMainLocation,
    setIsPlottingMainLocation,
    addMonitoredBase,
    farmPin,
    setFarmPin,
    farmDraft,
    drawBoundary,
    outlineClosed,
    monitoredBases,
    primaryBaseId,
  } = useAppStore();

  const isPlottingRef = useRef(isPlottingMainLocation);
  useEffect(() => {
    isPlottingRef.current = isPlottingMainLocation;
  }, [isPlottingMainLocation]);

  useMapEvents({
    async click(e) {
      if (isPlottingRef.current) {
        const state = useAppStore.getState();
        if (state.farmDraft) {
          const point = { lat: e.latlng.lat, lng: e.latlng.lng };
          if (state.drawBoundary) {
            const boundary = state.farmDraft.boundary ?? [];
            if (state.outlineClosed) return;
            const screen = (v: typeof point) => e.target.latLngToContainerPoint(v) as L.Point;
            const nearby = boundary.findIndex((v) => screen(v).distanceTo(e.containerPoint) <= 18);
            if (nearby === 0 && boundary.length >= 3) {
              state.setOutlineClosed(true);
              return;
            }
            if (nearby !== -1) return;
            if (boundary.length < 50 && !boundary.some((vertex) => vertex.lat === point.lat && vertex.lng === point.lng)) {
              state.setFarmBoundary([...boundary, point]);
            }
          } else {
            state.setFarmPin(point);
          }
          return;
        }
        let name = "Main Field";
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${e.latlng.lat}&lon=${e.latlng.lng}`,
          );
          const data = await res.json();
          name =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            data.address?.municipality ||
            data.display_name?.split(",")[0] ||
            "Main Field";
        } catch (err) {
          console.error(err);
        }

        addMonitoredBase({ lat: e.latlng.lat, lng: e.latlng.lng, name });
        setIsPlottingMainLocation(false);
      } else {
        onLocationSelect(e.latlng.lat, e.latlng.lng);
      }
    },
  });

  const getBounds = (lat: number, lng: number) => {
    const latRadius = radius / 111320;
    const lngRadius = radius / (111320 * Math.cos((lat * Math.PI) / 180));
    return [
      [lat - latRadius, lng - lngRadius],
      [lat + latRadius, lng + lngRadius],
    ] as [number, number][];
  };

  const corners = (drawBoundary ? farmDraft?.boundary ?? [] : []).map((point) => L.latLng(point.lat, point.lng));
  const selectedField = monitoredBases.find(
    (field) => field.lat === selectedLocation?.lat && field.lng === selectedLocation?.lng,
  );
  const boundaryStyle = { className: "saved-outline", color: "#1f5c3e", weight: 3, fillOpacity: 0.2 };

  return (
    <>
      {corners.length >= 3 && (
        <Polygon
          positions={corners}
          interactive={false}
          pathOptions={{
            color: "#89d5a4",
            fillColor: "#89d5a4",
            fillOpacity: outlineClosed ? 0.28 : 0.14,
            weight: 3,
            dashArray: outlineClosed ? undefined : "6 6",
          }}
        />
      )}
      {corners.length >= 2 && (
        <Polyline positions={corners} interactive={false} pathOptions={{ color: "#89d5a4", weight: 3 }} />
      )}
      {corners.map((point, index) => (
        <CircleMarker
          key={index}
          center={point}
          interactive={false}
          radius={index ? 6 : 10}
          pathOptions={{
            className: "plot-corner",
            color: "#062112",
            weight: 3,
            fillOpacity: 1,
            fillColor: index ? "#ffffff" : "#89d5a4",
          }}
        />
      ))}
      {monitoredBases
        .filter((base) => base.boundary?.length)
        .map((base) => (
          <Polygon
            key={base.id}
            positions={base.boundary!.map((point) => L.latLng(point.lat, point.lng))}
            pathOptions={boundaryStyle}
            interactive={false}
          />
        ))}
      {monitoredBases
        .filter((base) => !base.boundary?.length)
        .map((base) => (
          <Marker
            key={base.id}
            position={[base.lat, base.lng]}
            icon={primaryBaseId === base.id ? baseIcon : customIcon}
          />
        ))}
      {farmPin && !drawBoundary && (
        <Marker
          position={[farmPin.lat, farmPin.lng]}
          title="Selected field pin (drag to adjust)"
          alt="Selected field pin"
          icon={draftPinIcon}
          draggable
          eventHandlers={{
            dragend(event) {
              const pos = (event.target as L.Marker).getLatLng();
              setFarmPin({ lat: pos.lat, lng: pos.lng });
            },
          }}
        />
      )}
      {selectedLocation && !farmDraft && !selectedField?.boundary?.length && (
        <>
          {!selectedField && <Marker position={[selectedLocation.lat, selectedLocation.lng]} icon={customIcon} />}
          <Rectangle
            bounds={getBounds(selectedLocation.lat, selectedLocation.lng)}
            pathOptions={{ color: "#1f5c3e", weight: 2, fillColor: "#89d5a4", fillOpacity: 0.22 }}
          />
        </>
      )}
    </>
  );
}

function ResizeFix() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function FlyToLocation({ center }: { center?: { lat: number; lng: number } | null }) {
  const map = useMap();

  useEffect(() => {
    if (!center) return;

    map.stop();
    const field = useAppStore
      .getState()
      .monitoredBases.find((f) => f.lat === center.lat && f.lng === center.lng);
    if (field?.boundary?.length) {
      map.fitBounds(L.latLngBounds(field.boundary.map((v) => L.latLng(v.lat, v.lng))), {
        paddingTopLeft: [30, 68],
        paddingBottomRight: [40, 36],
        maxZoom: 19,
        animate: false,
      });
      return;
    }
    const target: L.LatLngExpression = [center.lat, center.lng];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      map.setView(target, 14, { animate: false });
    } else {
      map.flyTo(target, 14, { duration: 0.7 });
    }
  }, [center, map]);

  return null;
}

function SavePin() {
  const { selectedLocation, farmDraft, setIsNamingWaypoint, setPendingWaypointCoords, farmerLanguage } = useAppStore();
  if (!selectedLocation || farmDraft) return null;
  const ceb = farmerLanguage === "ceb";
  return (
    <Button
      variant="secondary"
      className="board-map-control"
      onClick={() => {
        setPendingWaypointCoords(selectedLocation);
        setIsNamingWaypoint(true);
      }}
    >
      <RiAddLine className="size-4" aria-hidden /> {ceb ? "Tipigi ang pin" : "Save pin"}
    </Button>
  );
}

function LocationButton({ onLocationSelect }: { onLocationSelect: (lat: number, lng: number) => void }) {
  const { setMapCenter, setLocationName, setToastMessage, farmDraft, drawBoundary, setFarmPin, farmerLanguage } =
    useAppStore();
  const [isLocating, setIsLocating] = useState(false);
  const ceb = farmerLanguage === "ceb";

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setToastMessage({
        type: "warning",
        title: ceb ? "Walay GPS" : "Location unavailable",
        text: ceb ? "Dili suportado ang lokasyon sa imong browser." : "Geolocation is not supported by your browser.",
      });
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setMapCenter({ lat: latitude, lng: longitude });
        if (farmDraft && !drawBoundary) {
          setFarmPin({ lat: latitude, lng: longitude });
        } else if (!farmDraft) {
          onLocationSelect(latitude, longitude);
          setLocationName(ceb ? "Imong lokasyon" : "Where you are");
        }
        setIsLocating(false);
      },
      () => {
        setToastMessage({
          type: "warning",
          title: ceb ? "Wala makuha ang lokasyon" : "Location permission needed",
          text: ceb
            ? "Susiha ang pagtugot sa lokasyon sa imong browser."
            : "Unable to retrieve your location. Check your browser permissions.",
        });
        setIsLocating(false);
      },
      { enableHighAccuracy: true },
    );
  };

  return (
    <Button variant="secondary" disabled={isLocating} onClick={handleLocate} className="board-map-control w-full">
      {isLocating ? (
        <RiLoader4Line className="size-4 animate-spin text-[var(--kabaw-green)] motion-reduce:animate-none" aria-hidden />
      ) : (
        <RiNavigationLine className="size-4 text-[var(--kabaw-green)]" aria-hidden />
      )}
      <span>{isLocating ? (ceb ? "Gipangita…" : "Locating…") : ceb ? "Akong lokasyon" : "My Location"}</span>
    </Button>
  );
}

export default function InteractiveMap({ onLocationSelect, radius = 25, mapCenter, selectedLocation }: MapProps) {
  // Default center over Mindanao highlands (Bukidnon)
  const defaultCenter: L.LatLngExpression = [8.04, 124.78];

  return (
    <div className="relative z-0 h-full min-h-[300px] w-full">
      <MapContainer
        center={defaultCenter}
        zoom={12}
        scrollWheelZoom
        className="h-full min-h-[300px] w-full overflow-hidden rounded-2xl"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://maps.google.com">Google Maps</a>'
          url="https://mt{s}.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}"
          subdomains={["0", "1", "2", "3"]}
          maxZoom={20}
          maxNativeZoom={19}
          updateWhenZooming={false}
          keepBuffer={4}
        />
        <ZoomControl position="bottomright" />
        <LocationMarker onLocationSelect={onLocationSelect} radius={radius} selectedLocation={selectedLocation} />
        <FlyToLocation center={mapCenter} />
        <ResizeFix />
      </MapContainer>
      <div className="absolute top-3 right-3 z-[400] flex flex-col items-end gap-2">
        <LocationButton onLocationSelect={onLocationSelect} />
        <SavePin />
      </div>
    </div>
  );
}
