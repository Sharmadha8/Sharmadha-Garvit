// The 3D Earth. Satellite texture + transparent country shapes with hairline
// borders. Handles hover (outline, lift, tooltip), idle rotation, and exposes
// zoomIn / zoomOut / reset to the parent through `ref`.
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import Globe from 'react-globe.gl'
import { getCountryColor } from '../config/layers'
import Tooltip from './Tooltip'

// Camera
const HOME_VIEW = { lat: 8, lng: 25, altitude: 2.1 } // starting / reset view
const MIN_ALTITUDE = 1.15 // closest zoom
const MAX_ALTITUDE = 4 // furthest zoom
const ZOOM_STEP = 0.75 // each zoom-in multiplies altitude by this
const CAMERA_MS = 500 // camera move duration

// Country shapes
const BORDER = 'rgba(255, 255, 255, 0.12)'
const BORDER_HOVER = 'rgba(237, 242, 251, 0.7)'
const ALT_REST = 0.006
const ALT_HOVER = 0.012
const ROTATE_SPEED = 0.35 // OrbitControls autoRotateSpeed (slow)
const transparent = () => 'rgba(0,0,0,0)'

export default function GlobeView({ ref, features, countriesByCode, activeLayer, playing, onCountrySelect }) {
  const globeRef = useRef(null)
  const wrapRef = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [ready, setReady] = useState(false)
  const [hovered, setHovered] = useState(null) // the hovered GeoJSON feature
  const [dragging, setDragging] = useState(false)

  // --- Size: fill the container and follow window resizes ---
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.floor(width), height: Math.floor(height) })
    })
    ro.observe(wrapRef.current)
    return () => ro.disconnect()
  }, [])

  // --- First render of the globe: set camera, listen for drags ---
  const handleReady = useCallback(() => {
    const globe = globeRef.current
    const controls = globe.controls()
    controls.autoRotateSpeed = ROTATE_SPEED
    controls.addEventListener('start', () => setDragging(true))
    controls.addEventListener('end', () => setDragging(false))
    globe.pointOfView(HOME_VIEW)
    setReady(true)
  }, [])

  // --- Idle rotation: on when "playing", paused while hovering a country or dragging ---
  useEffect(() => {
    if (!ready) return
    globeRef.current.controls().autoRotate = playing && !hovered && !dragging
  }, [ready, playing, hovered, dragging])

  // --- Camera helpers used by the zoom / reset buttons (via ref) ---
  useImperativeHandle(
    ref,
    () => {
      const zoomBy = (factor) => {
        const globe = globeRef.current
        if (!globe) return
        const { altitude } = globe.pointOfView()
        const next = Math.min(MAX_ALTITUDE, Math.max(MIN_ALTITUDE, altitude * factor))
        globe.pointOfView({ altitude: next }, CAMERA_MS)
      }
      return {
        zoomIn: () => zoomBy(ZOOM_STEP),
        zoomOut: () => zoomBy(1 / ZOOM_STEP),
        reset: () => globeRef.current?.pointOfView(HOME_VIEW, CAMERA_MS * 2),
      }
    },
    [],
  )

  // --- Polygon styling ---
  // Fill comes from config/layers.js (transparent for now).
  const capColor = useCallback(
    (f) => getCountryColor(countriesByCode.get(f.__code) ?? null, activeLayer),
    [countriesByCode, activeLayer],
  )
  const strokeColor = useCallback((f) => (f === hovered ? BORDER_HOVER : BORDER), [hovered])
  const altitude = useCallback((f) => (f === hovered ? ALT_HOVER : ALT_REST), [hovered])

  // --- Hover: remember the feature and switch the cursor ---
  const handleHover = useCallback((f) => {
    setHovered(f ?? null)
    if (wrapRef.current) wrapRef.current.style.cursor = f ? 'pointer' : 'grab'
  }, [])

  // --- Click ---
  const handleClick = useCallback(
    (f) => {
      const countryCode = f.__code
      // TODO (team): fly to country + open report
      console.log(countryCode)
      onCountrySelect(countryCode)
    },
    [onCountrySelect],
  )

  // Name for the tooltip: our dataset's name if we have it, else the map's name.
  const hoveredName = useMemo(
    () => (hovered ? (countriesByCode.get(hovered.__code)?.name ?? hovered.__name) : null),
    [hovered, countriesByCode],
  )

  return (
    <div className="globe-wrap" ref={wrapRef} onPointerLeave={() => handleHover(null)}>
      {size.width > 0 && (
        <Globe
          ref={globeRef}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          globeImageUrl="/textures/earth-blue-marble.jpg"
          bumpImageUrl="/textures/earth-topology.png"
          showAtmosphere
          atmosphereColor="#9DB8E0"
          atmosphereAltitude={0.15}
          onGlobeReady={handleReady}
          polygonsData={features}
          polygonCapColor={capColor}
          polygonSideColor={transparent}
          polygonStrokeColor={strokeColor}
          polygonAltitude={altitude}
          polygonsTransitionDuration={150}
          onPolygonHover={handleHover}
          onPolygonClick={handleClick}
        />
      )}
      <Tooltip title={hoveredName} />
    </div>
  )
}
