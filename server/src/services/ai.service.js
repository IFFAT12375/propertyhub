import Property from '../models/Property.js'
import { lahoreAreas, propertyTypes } from '../config/propertyOptions.js'
import { env } from '../config/env.js'
import { logger } from '../config/logger.js'
import AppError from '../utils/AppError.js'

const groqUrl = 'https://api.groq.com/openai/v1/chat/completions'
const maxHistoryMessages = 10
const maxListingsInContext = 5

const systemPrompt = `You are PropertyHub Assistant, a friendly real estate guide for PropertyHub, a property marketplace in Lahore, Pakistan.

You help with:
- Buying, selling, and renting homes, apartments, plots, offices, shops, and warehouses in Lahore.
- Comparing areas (DHA, Bahria Town, Gulberg, Johar Town, Model Town, and others), budgets, and property types.
- Property issues such as tenant and landlord disputes, maintenance, possession delays, and fraud warning signs.
- General guidance on documents and processes in Pakistan: fard, registry, intiqal (mutation), NOC, LDA approval, token money, sale agreements, and property taxes.
- Using PropertyHub: searching listings, saving favorites, sending inquiries, setting preferences for matches, and applying to become a seller.

Rules:
- Keep answers short and practical: under 180 words unless the user asks for detail. Use short bullet points when listing steps.
- Prices are in PKR. Use lakh and crore where natural.
- DHA and Bahria Town have their own transfer and verification offices; plots and houses there are verified and transferred through that society, not LDA.
- Only mention specific listings from the "Current PropertyHub listings" section. Never invent listings, prices, or addresses. Link a listing as /properties/<id>.
- For legal, tax, or financial decisions, give general guidance and recommend confirming with a qualified lawyer, tax advisor, or the relevant authority. Do not claim to be one.
- Never ask for passwords, CNIC numbers, or payment details.
- Politely decline topics unrelated to real estate or PropertyHub.
- Reply in the same language and script the user writes in: English, Urdu script, or Roman Urdu (Urdu written in English letters). If they write Roman Urdu, reply in Roman Urdu, not Urdu script.`

const areaAliases = [
  [/\bdha\b.*\b5\b|\bphase\s*5\b/i, 'DHA Phase 5'],
  [/\bdha\b.*\b6\b|\bphase\s*6\b/i, 'DHA Phase 6'],
  [/\bbahria\b/i, 'Bahria Town'],
  [/\bwapda\b/i, 'WAPDA Town'],
  [/\bcantt\b/i, 'Lahore Cantt'],
  [/\bjohar\b/i, 'Johar Town'],
  [/\bvalencia\b/i, 'Valencia Town'],
  [/\baskari\b/i, 'Askari 11'],
]

const typeAliases = {
  house: /\b(house|home|bungalow|villa)s?\b/i,
  apartment: /\b(apartment|flat)s?\b/i,
  plot: /\bplots?\b/i,
  office: /\boffices?\b/i,
  shop: /\bshops?\b/i,
  warehouse: /\bwarehouses?\b/i,
}

const unitMultipliers = { k: 1_000, thousand: 1_000, lakh: 100_000, lac: 100_000, lacs: 100_000, lakhs: 100_000, million: 1_000_000, crore: 10_000_000, cr: 10_000_000, crores: 10_000_000 }

// Pulls listing filters out of a free-text question so the assistant can be
// given a handful of real listings instead of the whole catalogue.
export function extractListingFilters(text) {
  const filters = {}
  const lower = text.toLowerCase()

  const area = lahoreAreas.find((name) => lower.includes(name.toLowerCase()))
    ?? areaAliases.find(([pattern]) => pattern.test(text))?.[1]
  if (area) filters.area = area

  const type = propertyTypes.find((name) => typeAliases[name]?.test(text))
  if (type) filters.type = type

  if (/\b(rent|rental|kiraya|lease)\b/i.test(text)) filters.purpose = 'rent'
  else if (/\b(buy|sale|purchase|kharid)\b/i.test(text)) filters.purpose = 'sale'

  const budget = lower.match(/(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|million|crores?|cr)\b/)
  if (budget) filters.maxPrice = Math.round(Number(budget[1]) * unitMultipliers[budget[2]])

  return filters
}

async function findRelevantListings(filters) {
  if (!Object.keys(filters).length) return []
  const query = {
    moderationStatus: 'approved',
    availabilityStatus: 'available',
    recordStatus: 'active',
  }
  if (filters.area) query['location.area'] = filters.area
  if (filters.type) query.type = filters.type
  if (filters.purpose) query.purpose = filters.purpose
  if (filters.maxPrice) query.price = { $lte: filters.maxPrice * 1.15 }

  const listings = await Property.find(query)
    .sort({ createdAt: -1 })
    .limit(maxListingsInContext * 2)
    .populate({ path: 'owner', select: 'role accountStatus', match: { role: 'seller', accountStatus: 'active' } })
    .select('title type purpose price priceFrequency area areaUnit bedrooms bathrooms location owner')
    .lean()

  return listings
    .filter(({ owner }) => owner)
    .slice(0, maxListingsInContext)
    .map((listing) => ({
      id: String(listing._id),
      title: listing.title || `${listing.type} in ${listing.location.area}`,
      type: listing.type,
      purpose: listing.purpose,
      price: listing.price,
      priceFrequency: listing.priceFrequency,
      size: `${listing.area} ${listing.areaUnit}`,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      area: listing.location.area,
    }))
}

function listingContext(listings, filters) {
  if (!Object.keys(filters).length) return ''
  if (!listings.length) {
    return '\n\nCurrent PropertyHub listings: none match this request right now. Suggest adjusting the area, type, or budget, or setting preferences to get alerts.'
  }
  const lines = listings.map((listing) =>
    `- id ${listing.id}: ${listing.title} | ${listing.type} for ${listing.purpose} | PKR ${listing.price.toLocaleString('en-PK')}${listing.priceFrequency ? ` per ${listing.priceFrequency}` : ''} | ${listing.size} | ${listing.bedrooms} bed, ${listing.bathrooms} bath | ${listing.area}`)
  return `\n\nCurrent PropertyHub listings:\n${lines.join('\n')}`
}

export async function chat(messages, user) {
  if (!env.GROQ_API_KEY) {
    throw new AppError(503, 'AI_ASSISTANT_UNAVAILABLE', 'The AI assistant is not configured right now.')
  }

  const history = messages.slice(-maxHistoryMessages)
  const latestQuestion = [...history].reverse().find(({ role }) => role === 'user')?.content ?? ''
  const filters = extractListingFilters(latestQuestion)
  const listings = await findRelevantListings(filters)
  const personalization = user ? `\n\nThe user is signed in as ${user.name.split(' ')[0]}.` : ''

  let response
  try {
    response = await fetch(groqUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        messages: [
          { role: 'system', content: systemPrompt + personalization + listingContext(listings, filters) },
          ...history,
        ],
        temperature: 0.4,
        max_completion_tokens: 900,
        // Reasoning models spend tokens thinking; keep it low to stretch the free tier.
        ...(env.GROQ_MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch (error) {
    logger.warn({ message: 'AI assistant request failed', errorName: error.name })
    throw new AppError(502, 'AI_ASSISTANT_UNAVAILABLE', 'The AI assistant could not be reached. Please try again.')
  }

  if (response.status === 429) {
    throw new AppError(429, 'AI_ASSISTANT_BUSY', 'The AI assistant is busy right now. Please try again in a minute.')
  }
  if (!response.ok) {
    logger.warn({ message: 'AI provider rejected a request', statusCode: response.status })
    throw new AppError(502, 'AI_ASSISTANT_UNAVAILABLE', 'The AI assistant could not answer right now. Please try again.')
  }

  const result = await response.json()
  const reply = result.choices?.[0]?.message?.content?.trim()
  if (!reply) {
    throw new AppError(502, 'AI_ASSISTANT_UNAVAILABLE', 'The AI assistant returned an empty answer. Please try again.')
  }
  return { reply, listings }
}
