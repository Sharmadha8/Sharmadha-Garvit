// The 3D Earth. Satellite texture + transparent country shapes with hairline
// borders. Handles the country tooltip and camera moves.
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import Globe from 'react-globe.gl'
import { describeCountry, getCountryColor, getLayer } from '../config/layers'
import Tooltip from './Tooltip'

// Camera
const HOME_VIEW = { lat: 8, lng: 25, altitude: 2.1 } // starting / reset view
const COUNTRY_CAMERA_MS = 850
const RESET_CAMERA_MS = 1000

// Country shapes
const BORDER = 'rgba(255, 255, 255, 0.12)'
const BORDER_HOVER = 'rgba(237, 242, 251, 0.7)'
const BORDER_SELECTED = '#ffc890'
const ALT_REST = 0.006
const ALT_HOVER = 0.012
const transparent = () => 'rgba(0,0,0,0)'

export default function GlobeView({ ref, features, layerContext, activeLayer, selectedCode, onCountrySelect, onReady }){
  const globeRef = useRef(null)
  const wrapRef = useRef(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [hovered, setHovered] = useState(null) // the hovered GeoJSON feature

  // --- Size: fill the container and follow window resizes ---
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width: Math.floor(width), height: Math.floor(height) })
    })
    ro.observe(wrapRef.current)
    return () => ro.disconnect()
  }, [])

  // Start at the home view. The camera can move as soon as the globe exists (the Earth texture may
  // still be loading), so tell the app it can fly then; a direct #/country link waits for this.
  const handleReady = useCallback(() => {
    globeRef.current?.pointOfView(HOME_VIEW)
  }, [])
  const hasSize = size.width > 0 && size.height > 0
  useEffect(() => {
    if(hasSize && globeRef.current) {
      onReady?.()
    }
  }, [hasSize, onReady])

  // The library handles drag, scroll and pinch. React only moves to a country or resets.
  useImperativeHandle(ref, () => ({
    flyTo(point){
      if(!globeRef.current) {
        return 0
      }
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const duration = reducedMotion ? 0 : COUNTRY_CAMERA_MS
      globeRef.current.pointOfView({ ...point, altitude: 1.65 }, duration)
      return duration
    },
    reset(){
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      globeRef.current?.pointOfView(HOME_VIEW, reducedMotion ? 0 : RESET_CAMERA_MS)
    },
  }), [])

  // --- Polygon styling ---
  // Earth shows the satellite texture; the other layers use measured values.
  const capColor = useCallback(
    (f) => getCountryColor(layerContext, f.__code, activeLayer),
    [layerContext, activeLayer],
  )
  const strokeColor = useCallback((feature) => {
    if(feature.__code === selectedCode) {
      return BORDER_SELECTED
    }
    return feature === hovered ? BORDER_HOVER : BORDER
  }, [hovered, selectedCode])
  const altitude = useCallback((feature) => (
    feature === hovered || feature.__code === selectedCode ? ALT_HOVER : ALT_REST
  ), [hovered, selectedCode])

  // --- Hover: remember the feature and switch the cursor ---
  const handleHover = useCallback((f) => {
    setHovered(f ?? null)
    if(wrapRef.current) {
      wrapRef.current.style.cursor = f ? 'pointer' : 'grab'
    }
  }, [])

  const handleClick = useCallback((feature) => {
    onCountrySelect(feature.__code)
  }, [onCountrySelect])

  // Tooltip: country, measure, value and the year it was reported.
  const hoveredName = hovered ? (layerContext?.statsByCode.get(hovered.__code)?.name ?? hovered.__name) : null
  const detail = hovered ? describeCountry(layerContext, hovered.__code, activeLayer) : null

  return (
    <div className="globe-wrap" ref={wrapRef} onPointerLeave={() => handleHover(null)}>
      {size.width > 0 && size.height > 0 && (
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
      <Tooltip title={selectedCode ? null : hoveredName} measure={getLayer(activeLayer)?.label} detail={detail} />
    </div>
  )
}
