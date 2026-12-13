import * as aiService from '../services/ai.service.js'

export async function chat(req, res) {
  const result = await aiService.chat(req.validated.body.messages, req.user)
  res.status(200).json({ success: true, data: result })
}
