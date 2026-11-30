// Bundle the map so the demo can load without fetching a remote asset.
let shapesPromise

export function getCountryShapes(){
  if(!shapesPromise){
    shapesPromise = fetch('/data/country-shapes.json')
      .then((response) => {
        if(!response.ok) {
          throw new Error('Could not load country shapes')
        }
        return response.json()
      })
      .then((shapes) => shapes.filter((shape) => shape.id !== 'ATA').map((shape) => {
        const { name, region, point } = shape.properties
        return {
          ...shape,
          __code: shape.id,
          __name: name,
          __region: region,
          __centroid: point?.every(Number.isFinite) ? { lng: point[0], lat: point[1] } : null,
        }
      }))
      .catch((error) => {
        shapesPromise = undefined
        throw error
      })
  }

  return shapesPromise
}
