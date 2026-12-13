import * as placesService from '../services/places.service.js'

export async function getNearbyPlaces(req, res) {
  const { lat, lng } = req.validated.query
  const result = await placesService.getNearbyPlaces(lat, lng)
  res.set('Cache-Control', 'public, max-age=3600')
  res.status(200).json({ success: true, data: result })
}
