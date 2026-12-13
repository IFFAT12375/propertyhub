import { z } from 'zod'
import { lahoreBounds } from '../config/propertyOptions.js'

export const nearbyPlacesQuerySchema = z.object({
  lat: z.coerce.number().finite().min(lahoreBounds.minLatitude).max(lahoreBounds.maxLatitude),
  lng: z.coerce.number().finite().min(lahoreBounds.minLongitude).max(lahoreBounds.maxLongitude),
}).strict()
