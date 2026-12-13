import authenticate from './authenticate.js'

// Attaches req.user when a valid access token is sent, but never blocks the request:
// an invalid or expired token is treated as a guest. Unlike optionalAuthenticate,
// which rejects bad tokens, this is for public routes that only personalise
// results (property search history, the AI assistant).
export default async function softAuthenticate(req, res, next) {
  if (!req.get('authorization')?.startsWith('Bearer ')) {
    next()
    return
  }
  try {
    await authenticate(req, res, () => {})
  } catch {
    // Ignore: the route still works for guests.
  }
  next()
}
