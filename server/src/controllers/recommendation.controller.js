import * as recommendationService from '../services/recommendation.service.js'

export async function getRecommendations(req, res) {
  const result = await recommendationService.getRecommendations(req.user._id, req.validated.query)
  res.status(200).json({ success: true, data: result })
}

export async function getPreferences(req, res) {
  const preferences = await recommendationService.getPreferences(req.user._id)
  res.status(200).json({ success: true, data: { preferences } })
}

export async function updatePreferences(req, res) {
  const preferences = await recommendationService.updatePreferences(req.user._id, req.validated.body)
  res.status(200).json({ success: true, data: { preferences } })
}
