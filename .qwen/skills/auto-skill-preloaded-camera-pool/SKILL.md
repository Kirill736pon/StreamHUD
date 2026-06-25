---
name: preloaded-camera-pool
description: Instant camera switching by preloading all iframe/video streams in DOM and toggling CSS visibility instead of destroying/recreating elements
source: auto-skill
extracted_at: '2026-06-25T17:56:55.868Z'
---

# Preloaded Camera Pool — Instant Camera Switching

## Problem

When an overlay shows a camera feed (webcam URL, IP camera stream, OBS browser source) and the active camera changes (e.g. spectator switches players in a match), the typical approach is to destroy the current `<iframe>` or `<video>` element and create a new one with the next URL. This causes a **10+ second delay** because:
- The browser must tear down the old stream connection
- Resolve the new URL and establish a new connection
- Buffer enough data before first frame renders

For live sports broadcast overlays, this delay is unacceptable — the camera should switch instantly when the spectator clicks a different player.

## Solution: Preloaded Camera Pool

Instead of rendering one camera element and swapping its `src`, render **all** camera sources simultaneously in the DOM. Keep non-active cameras hidden via CSS (`visibility: hidden; opacity: 0`). When switching, toggle which layer is visible — no element creation/teardown, no new connection, **instant switch**.

### Architecture

```
┌─ PreloadedCameraPool ──────────────────────────┐
│  position: relative; width: 100%; aspect-ratio  │
│  ┌─ Layer (hidden) ─────────────────────────┐   │
│  │  visibility:hidden; opacity:0;           │   │
│  │  <iframe src="camera1_url">              │   │
│  └──────────────────────────────────────────┘   │
│  ┌─ Layer (ACTIVE) ─────────────────────────┐   │
│  │  visibility:visible; opacity:1;          │   │
│  │  <iframe src="camera2_url">              │   │
│  └──────────────────────────────────────────┘   │
│  ┌─ Layer (hidden) ─────────────────────────┐   │
│  │  visibility:hidden; opacity:0;           │   │
│  │  <iframe src="camera3_url">              │   │
│  └──────────────────────────────────────────┘   │
└─────────────────────────────────────────────────┘
```

Each layer is `position: absolute; inset: 0` so they stack. Only the active one is visible.

### CSS Classes

```css
.hud-camera-pool {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
}

.hud-camera-pool-layer {
  position: absolute;
  inset: 0;
  transition: opacity 0.15s ease;
}

.hud-camera-pool-layer--hidden {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}

.hud-camera-pool-layer--active {
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
}
```

**Key:** Use `visibility: hidden` (NOT `display: none`). `display: none` causes browsers to stop rendering/loading iframe content, which would mean hidden cameras disconnect and need to reconnect when shown. `visibility: hidden` keeps the iframe fully active in the background — stream stays connected, frames keep arriving, ready for instant reveal.

### Component Implementation

```tsx
function PreloadedCameraPool({
  urls,       // all camera URLs to preload
  activeUrl,  // currently active camera URL
  disabled,   // if webcams are disabled
}: {
  urls: string[];
  activeUrl?: string;
  disabled?: boolean;
}) {
  if (disabled) return <Placeholder text="КАМЕРА СКРЫТА" />;
  if (urls.length === 0) return <Placeholder text="КАМЕРА ВЫКЛЮЧЕНА" />;

  // Include activeUrl even if not in preloaded list (handles new/dynamic URLs)
  const allUrls = activeUrl && !urls.includes(activeUrl)
    ? [...urls, activeUrl]
    : urls;

  return (
    <div className="hud-camera-pool">
      {allUrls.map((url) => {
        const isActive = url === activeUrl;
        const isVideoFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

        return (
          <div key={url} className={`hud-camera-pool-layer ${
            isActive ? "hud-camera-pool-layer--active" : "hud-camera-pool-layer--hidden"
          }`}>
            {isVideoFile ? (
              <video className="hud-camera" src={url} autoPlay muted loop playsInline />
            ) : (
              <iframe className="hud-camera" src={url} allow="camera; microphone; autoplay; fullscreen" />
            )}
          </div>
        );
      })}
    </div>
  );
}
```

### Collecting All Camera URLs

```tsx
const allCameraUrls = useMemo(() => {
  const urls = new Set<string>();
  for (const p of allPlayers) {
    if (p.cameraUrl) urls.add(p.cameraUrl);
  }
  if (gsiPlayer?.cameraUrl) urls.add(gsiPlayer.cameraUrl);
  if (settings.homeCameraUrl) urls.add(settings.homeCameraUrl);
  if (settings.awayCameraUrl) urls.add(settings.awayCameraUrl);
  for (const url of Object.values(settings.playerCameraUrls)) {
    if (url) urls.add(url);
  }
  return [...urls];
}, [allPlayers, gsiPlayer, settings]);
```

Use `Set` to deduplicate URLs — multiple players may share the same camera URL (e.g. team camera).

### Where to Apply in OverlayPreview.tsx

Replace `<CameraFrame cameraUrl={activeCameraUrl}>` with `<PreloadedCameraPool urls={allCameraUrls} activeUrl={activeCameraUrl}>` in `renderFullHud()`.

The old `CameraFrame` single-element component becomes unused and should be removed (TS strict mode flags unused declarations as errors).

## Trade-offs

| Aspect | Impact |
|--------|--------|
| **Switching speed** | Instant (~0ms) vs 10+ seconds |
| **Bandwidth** | All streams active simultaneously — 10 webcam streams ≈ 20 Mbps total |
| **CPU/memory** | All iframe/video elements rendered, decoding in background |
| **Initial load** | Slightly longer (all cameras start buffering at once) |
| **Network constraints** | For local/LAN networks, 10 parallel streams is fine; for constrained bandwidth, consider reducing pool size or only preloading adjacent players |

## Edge Cases

- **activeUrl not in urls list** — The pool adds it dynamically so it still renders (with initial loading delay for that one, but subsequent switches back to preloaded URLs are instant)
- **No URLs at all** — Render placeholder ("КАМЕРА ВЫКЛЮЧЕНА")
- **Webcams disabled** — Render placeholder ("КАМЕРА СКРЫТА")
- **Video files (.mp4/.webm)** — Use `<video>` element instead of `<iframe>`, same pooling logic applies
- **Duplicate URLs** — `Set` deduplicates; no redundant iframe elements

## When to Use This Pattern

- Overlay systems where camera source switches frequently (spectator mode, director controls)
- Any UI where switching between multiple live video/iframe sources needs to be seamless
- OBS browser source overlays for live broadcasts

## When NOT to Use

- Only one camera URL ever (no switching needed)
- Bandwidth is severely constrained (mobile, remote server with limited uplink)
- Camera URLs are ephemeral and change every few seconds (pool would be constantly adding/removing elements)
