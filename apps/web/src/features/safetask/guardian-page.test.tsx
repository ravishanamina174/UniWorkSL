import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuardianPage } from "./guardian-page";

const leaflet = vi.hoisted(() => {
  const mapInstance = { setView: vi.fn(), panTo: vi.fn(), remove: vi.fn(), invalidateSize: vi.fn() };
  mapInstance.setView.mockReturnValue(mapInstance);
  const marker = { addTo: vi.fn(), setLatLng: vi.fn() };
  marker.addTo.mockReturnValue(marker);
  const tile = { addTo: vi.fn(), on: vi.fn() };
  tile.addTo.mockReturnValue(tile);
  tile.on.mockReturnValue(tile);
  return { map: vi.fn(() => mapInstance), circleMarker: vi.fn(() => marker), tileLayer: vi.fn(() => tile), mapInstance, marker, tile };
});
vi.mock("leaflet", () => ({ map: leaflet.map, circleMarker: leaflet.circleMarker, tileLayer: leaflet.tileLayer }));
vi.mock("@/lib/env", () => ({ getApiBaseUrl: () => "https://api.uniwork.example" }));

const position = {
  status: "ACTIVE", taskTitle: "Garden task", generalTaskLocation: "Colombo, Sri Lanka", taskStatus: "STARTED",
  startedAt: "2026-12-02T07:00:00Z", expiresAt: null, latitude: 6.9271, longitude: 79.8612,
  accuracyMeters: 12, lastUpdatedAt: "2026-12-02T07:01:00Z",
};
const reply = (body: unknown, status = 200) => ({ ok: status === 200, status, json: async () => body });

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SAFETASK_TILE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SAFETASK_TILE_ATTRIBUTION", "");
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { callback(0); return 1; });
  leaflet.map.mockImplementation(() => leaflet.mapInstance);
  leaflet.circleMarker.mockImplementation(() => leaflet.marker);
  leaflet.tileLayer.mockImplementation(() => leaflet.tile);
  leaflet.mapInstance.setView.mockReturnValue(leaflet.mapInstance);
  leaflet.marker.addTo.mockReturnValue(leaflet.marker);
  leaflet.tile.addTo.mockReturnValue(leaflet.tile);
  leaflet.tile.on.mockReturnValue(leaflet.tile);
  leaflet.map.mockClear(); leaflet.circleMarker.mockClear(); leaflet.tileLayer.mockClear();
  leaflet.mapInstance.panTo.mockClear(); leaflet.mapInstance.remove.mockClear(); leaflet.marker.setLatLng.mockClear(); leaflet.marker.addTo.mockClear();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("Guardian location sharing", () => {
  it("opens a private link, renders OpenStreetMap, and moves one marker after a refresh", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(reply(position)).mockResolvedValueOnce(reply({ ...position, latitude: 6.928, longitude: 79.862 }));
    vi.stubGlobal("fetch", fetcher);
    const interval = vi.spyOn(window, "setInterval");
    render(<GuardianPage token="private-token" />);
    expect(await screen.findByText("Coordinates: 6.9271, 79.8612")).toBeInTheDocument();
    await waitFor(() => expect(leaflet.marker.addTo).toHaveBeenCalled());
    expect(fetcher).toHaveBeenCalledWith("https://api.uniwork.example/api/v1/public/safetask/private-token", expect.objectContaining({ cache: "no-store", referrerPolicy: "no-referrer" }));
    expect(leaflet.tileLayer).toHaveBeenCalledWith("https://tile.openstreetmap.org/{z}/{x}/{y}.png", expect.objectContaining({ attribution: expect.stringContaining("OpenStreetMap") }));
    expect(screen.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=6.9271,79.8612");
    const refresh = interval.mock.calls.find(([, delay]) => delay === 60_000)?.[0] as (() => void) | undefined;
    expect(refresh).toBeDefined();
    await act(async () => { refresh?.(); });
    expect(await screen.findByText("Coordinates: 6.928, 79.862")).toBeInTheDocument();
    await waitFor(() => expect(leaflet.marker.setLatLng).toHaveBeenCalledWith([6.928, 79.862]));
    expect(leaflet.mapInstance.panTo).toHaveBeenCalledWith([6.928, 79.862]);
    expect(leaflet.map).toHaveBeenCalledTimes(1);
    const tileError = leaflet.tile.on.mock.calls.find(([event]) => event === "tileerror")?.[1] as (() => void) | undefined;
    act(() => { tileError?.(); });
    expect(screen.getByText(/Map tiles are temporarily unavailable/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open in Google Maps" })).toBeInTheDocument();
  });

  it("keeps the map hidden until a valid location arrives", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply({ ...position, latitude: null, longitude: null })).mockResolvedValueOnce(reply({ ...position, latitude: 100, longitude: 79.86 })));
    const interval = vi.spyOn(window, "setInterval");
    render(<GuardianPage token="private-token" />);
    expect(await screen.findByText(/No location has been shared yet/)).toBeInTheDocument();
    expect(leaflet.map).not.toHaveBeenCalled();
    const refresh = interval.mock.calls.find(([, delay]) => delay === 60_000)?.[0] as (() => void) | undefined;
    await act(async () => { refresh?.(); });
    expect(await screen.findByText(/latest shared coordinates are invalid/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open in Google Maps" })).not.toBeInTheDocument();
    expect(leaflet.map).not.toHaveBeenCalled();
  });

  it("removes the shared map after the link is revoked or expires", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(reply(position)).mockResolvedValueOnce(reply({}, 404)));
    const interval = vi.spyOn(window, "setInterval");
    render(<GuardianPage token="private-token" />);
    await waitFor(() => expect(leaflet.marker.addTo).toHaveBeenCalled());
    const refresh = interval.mock.calls.find(([, delay]) => delay === 60_000)?.[0] as (() => void) | undefined;
    await act(async () => { refresh?.(); });
    expect(await screen.findByText("Location Sharing Has Ended")).toBeInTheDocument();
    await waitFor(() => expect(leaflet.mapInstance.remove).toHaveBeenCalled());
    expect(screen.queryByText(/Coordinates:/)).not.toBeInTheDocument();
  });
});
