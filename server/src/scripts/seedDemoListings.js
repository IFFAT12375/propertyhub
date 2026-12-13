// Fills a development database with approved sample listings so the home page,
// search, and map have something to show. Safe to re-run: it replaces the
// sample seller's previous listings and images.
//
//   npm run seed:demo
//   npm run seed:demo -- --remove   (delete the sample seller and listings)
//
// Photos in ./seed-images are from Unsplash (free to use under the Unsplash License).
import { randomBytes } from 'node:crypto'
import { copyFile, mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectDatabase, disconnectDatabase } from '../config/database.js'
import { env } from '../config/env.js'
import { lahoreAreaCenters } from '../config/propertyOptions.js'
import Property from '../models/Property.js'
import User from '../models/User.js'
import {
  createImageFilename,
  removePublishedImages,
  uploadDirectory,
} from '../utils/imageStorage.js'

const sampleSellerEmail = 'sample-listings@propertyhub.invalid'
const imageDirectory = fileURLToPath(new URL('./seed-images/', import.meta.url))
const day = 24 * 60 * 60 * 1000

// [latitude offset, longitude offset] keeps pins inside each neighbourhood
// without stacking them on the centre point.
const listings = [
  {
    area: 'DHA Phase 6', offset: [0.004, -0.006], block: 'Block C',
    title: '1 Kanal modern house with basement',
    type: 'house', purpose: 'sale', price: 98_000_000, size: [1, 'kanal'], beds: 6, baths: 7,
    images: ['house-1.jpg', 'interior-1.jpg'],
    description: 'Double-storey house on a 1 kanal plot with a full basement, home theatre, and a lawn facing the park. Imported kitchen fittings, solar backup for the main floor, and servant quarters with a separate entrance. Possession on transfer.',
  },
  {
    area: 'DHA Phase 6', offset: [-0.003, 0.005], block: 'Block K',
    title: '10 Marla house near Lalik Chowk',
    type: 'house', purpose: 'rent', price: 210_000, frequency: 'month', size: [10, 'marla'], beds: 4, baths: 5,
    images: ['house-2.jpg', 'interior-2.jpg'],
    description: 'Well-kept 10 marla house available for rent. Four bedrooms with attached baths, a drawing and dining room, and covered parking for two cars. Walking distance to the commercial area and a mosque. Families preferred.',
  },
  {
    area: 'DHA Phase 5', offset: [0.002, 0.003], block: 'Block D',
    title: '1 Kanal corner house on a 50 ft road',
    type: 'house', purpose: 'sale', price: 85_000_000, size: [1, 'kanal'], beds: 5, baths: 6,
    images: ['house-4.jpg', 'interior-1.jpg'],
    description: 'Corner house on a wide road with extra land on the side. Five bedrooms, two lounges, and a rooftop terrace. Recently repainted, with new wooden flooring upstairs. Close to schools and the Phase 5 commercial area.',
  },
  {
    area: 'Gulberg', offset: [0.003, -0.002], block: 'Gulberg III',
    title: '2 bed apartment on MM Alam Road',
    type: 'apartment', purpose: 'rent', price: 145_000, frequency: 'month', size: [1350, 'sq ft'], beds: 2, baths: 2,
    images: ['apartment-1.jpg', 'apartment-2.jpg'],
    description: 'Furnished apartment on the 7th floor with a city view. Building has a lift, standby generator, gym, and reserved basement parking. Restaurants and banks are a short walk away.',
  },
  {
    area: 'Gulberg', offset: [-0.004, 0.004], block: 'Main Boulevard',
    title: 'Ground floor shop on Main Boulevard',
    type: 'shop', purpose: 'sale', price: 62_000_000, size: [650, 'sq ft'], beds: 0, baths: 1,
    images: ['shop-1.jpg'],
    description: 'Ground floor shop with a glass front and heavy footfall throughout the day. Currently rented to a clothing brand, so it suits an investor looking for steady rental income. Mezzanine storage included.',
  },
  {
    area: 'Gulberg', offset: [0.001, 0.007], block: 'Gulberg II',
    title: 'Office floor near Liberty Market',
    type: 'office', purpose: 'rent', price: 380_000, frequency: 'month', size: [2400, 'sq ft'], beds: 0, baths: 2,
    images: ['office-1.jpg'],
    description: 'Open-plan office floor with a reception, two meeting rooms, and a kitchenette. Central air conditioning, fibre internet in the building, and 24/7 security. Suitable for a software house or a consultancy.',
  },
  {
    area: 'Johar Town', offset: [0.003, 0.002], block: 'Block J',
    title: '5 Marla house near Emporium Mall',
    type: 'house', purpose: 'sale', price: 23_500_000, size: [5, 'marla'], beds: 3, baths: 4,
    images: ['house-3.jpg'],
    description: 'Compact double-storey house in a quiet street. Three bedrooms, a TV lounge, and a modern kitchen. Gas, electricity, and water connections are all in place. Ten minutes from Emporium Mall and the Expo Centre.',
  },
  {
    area: 'Johar Town', offset: [-0.004, -0.003], block: 'Block R1',
    title: '10 Marla residential plot',
    type: 'plot', purpose: 'sale', price: 31_000_000, size: [10, 'marla'], beds: 0, baths: 0,
    images: ['plot-1.jpg'],
    description: 'Level residential plot with all dues cleared. Possession is available and the surrounding houses are built, so construction can start right away. Close to the Canal Road and a park.',
  },
  {
    area: 'Bahria Town', offset: [0.005, 0.004], block: 'Sector C',
    title: '8 Marla house with solar system',
    type: 'house', purpose: 'sale', price: 27_000_000, size: [8, 'marla'], beds: 3, baths: 4,
    images: ['house-5.jpg', 'interior-2.jpg'],
    description: 'Brand new house with a 5 kW solar setup and net metering. Three bedrooms, open kitchen, and a small front lawn. Walking distance to the grand mosque and the commercial area.',
  },
  {
    area: 'Bahria Town', offset: [-0.004, -0.005], block: 'Sector E',
    title: '1 bed apartment for rent',
    type: 'apartment', purpose: 'rent', price: 55_000, frequency: 'month', size: [620, 'sq ft'], beds: 1, baths: 1,
    images: ['apartment-2.jpg'],
    description: 'Neat one-bedroom apartment for a small family or working professional. Lift, backup power, and security in the building. Monthly maintenance included in the rent.',
  },
  {
    area: 'Model Town', offset: [0.002, -0.003], block: 'Block G',
    title: '2 Kanal house on a tree-lined road',
    type: 'house', purpose: 'sale', price: 160_000_000, size: [2, 'kanal'], beds: 6, baths: 6,
    images: ['house-6.jpg', 'interior-1.jpg'],
    description: 'Older house on a large 2 kanal plot in one of the greenest parts of the city. Big lawn, mature trees, and a separate annexe. Ideal for renovation or a new build.',
  },
  {
    area: 'Garden Town', offset: [-0.002, 0.002], block: 'Ali Block',
    title: '1 Kanal house for rent near Barkat Market',
    type: 'house', purpose: 'rent', price: 275_000, frequency: 'month', size: [1, 'kanal'], beds: 5, baths: 5,
    images: ['house-7.jpg'],
    description: 'Spacious family house with five bedrooms and two kitchens. Near Barkat Market, hospitals, and good schools. Available from next month, with a minimum one-year lease.',
  },
  {
    area: 'Lahore Cantt', offset: [0.003, 0.003], block: 'Sarwar Road',
    title: '3 bed apartment in a gated building',
    type: 'apartment', purpose: 'sale', price: 42_000_000, size: [2100, 'sq ft'], beds: 3, baths: 3,
    images: ['apartment-1.jpg', 'interior-2.jpg'],
    description: 'Three-bedroom apartment in a secure gated building in the Cantonment. Two covered parking spaces, a play area for children, and a lift. Near the airport road and Fortress Stadium.',
  },
  {
    area: 'WAPDA Town', offset: [0.002, 0.004], block: 'Block K2',
    title: '10 Marla house near the roundabout',
    type: 'house', purpose: 'sale', price: 38_500_000, size: [10, 'marla'], beds: 4, baths: 5,
    images: ['house-8.jpg'],
    description: 'Solid double-storey house with four bedrooms and a separate drawing room. Close to the WAPDA Town roundabout, markets, and schools. Owner is moving abroad, so the price is negotiable.',
  },
  {
    area: 'Valencia Town', offset: [-0.002, -0.003], block: 'Block E',
    title: '5 Marla house in a gated society',
    type: 'house', purpose: 'rent', price: 75_000, frequency: 'month', size: [5, 'marla'], beds: 3, baths: 3,
    images: ['house-3.jpg'],
    description: 'Clean house in a gated society with a park nearby. Three bedrooms, a lounge, and a car porch. Quiet street, good for families.',
  },
  {
    area: 'Askari 11', offset: [0.002, 0.002], block: 'Sector B',
    title: '3 bed apartment with a park view',
    type: 'apartment', purpose: 'rent', price: 95_000, frequency: 'month', size: [1850, 'sq ft'], beds: 3, baths: 3,
    images: ['apartment-2.jpg', 'apartment-1.jpg'],
    description: 'Third floor apartment overlooking the central park. Three bedrooms, a utility room, and a balcony. Secure community with a gym, a mosque, and a school inside.',
  },
  {
    area: 'Lahore Cantt', offset: [-0.005, -0.006], block: 'Walton Road',
    title: 'Warehouse on Walton Road',
    type: 'warehouse', purpose: 'rent', price: 450_000, frequency: 'month', size: [12000, 'sq ft'], beds: 0, baths: 2,
    images: ['warehouse-1.jpg'],
    description: 'Covered warehouse with a 22 ft ceiling and a loading bay that takes containers. Three-phase electricity, an office cabin, and room for trucks to turn inside the compound.',
  },
  {
    area: 'DHA Phase 5', offset: [-0.004, -0.004], block: 'Block L',
    title: '1 Kanal plot near the park',
    type: 'plot', purpose: 'sale', price: 52_000_000, size: [1, 'kanal'], beds: 0, baths: 0,
    images: ['plot-1.jpg'],
    description: 'Residential plot facing a park, with possession and utility connections available. A good spot to build a family home in a settled block.',
  },
]

const categoryByType = {
  house: 'residential', apartment: 'residential', plot: 'residential',
  office: 'commercial', shop: 'commercial', warehouse: 'commercial',
}

async function copySeedImage(name, order) {
  const source = path.join(imageDirectory, name)
  const filename = createImageFilename('image/jpeg')
  await copyFile(source, path.join(uploadDirectory, filename))
  const { size } = await stat(source)
  return { filename, originalName: name, mimeType: 'image/jpeg', size, order }
}

async function removeSampleListings(seller) {
  const previous = await Property.find({ owner: seller._id }).select('images').lean()
  await Property.deleteMany({ owner: seller._id })
  await removePublishedImages(previous.flatMap(({ images }) => images.map(({ filename }) => filename)))
  return previous.length
}

async function findOrCreateSampleSeller() {
  const existing = await User.findOne({ email: sampleSellerEmail })
  if (existing) return existing
  return User.create({
    name: 'PropertyHub Sample Listings',
    email: sampleSellerEmail,
    // Random password: nobody signs in to this account.
    passwordHash: await User.hashPassword(randomBytes(24).toString('base64url')),
    role: 'seller',
    signupType: 'seller',
    emailVerifiedAt: new Date(),
  })
}

async function seed() {
  const seller = await findOrCreateSampleSeller()
  const removed = await removeSampleListings(seller)
  await mkdir(uploadDirectory, { recursive: true })

  const now = Date.now()
  for (const [index, listing] of listings.entries()) {
    const [latitude, longitude] = lahoreAreaCenters[listing.area]
    const createdAt = new Date(now - index * 0.7 * day)
    await Property.create({
      owner: seller._id,
      title: listing.title,
      description: listing.description,
      category: categoryByType[listing.type],
      type: listing.type,
      purpose: listing.purpose,
      price: listing.price,
      priceFrequency: listing.frequency ?? null,
      area: listing.size[0],
      areaUnit: listing.size[1],
      bedrooms: listing.beds,
      bathrooms: listing.baths,
      location: {
        area: listing.area,
        block: listing.block,
        latitude: Number((latitude + listing.offset[0]).toFixed(6)),
        longitude: Number((longitude + listing.offset[1]).toFixed(6)),
      },
      images: await Promise.all(listing.images.map(copySeedImage)),
      phoneVisible: false,
      moderationStatus: 'approved',
      reviewedAt: createdAt,
      // Already "announced", so seeding never sends match alerts.
      matchNotifiedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
    })
  }
  console.log(`Sample listings ready: ${listings.length} created, ${removed} replaced.`)
}

async function remove() {
  const seller = await User.findOne({ email: sampleSellerEmail })
  if (!seller) {
    console.log('No sample listings to remove.')
    return
  }
  const removed = await removeSampleListings(seller)
  await User.deleteOne({ _id: seller._id })
  console.log(`Removed the sample seller and ${removed} listings.`)
}

if (process.env.NODE_ENV === 'test') {
  console.error('Sample listings are not available in test mode.')
  process.exitCode = 1
} else if (env.APP_ENV === 'production' && !process.argv.includes('--allow-production')) {
  console.error('Refusing to add sample listings to production. Pass --allow-production to override.')
  process.exitCode = 1
} else {
  try {
    await connectDatabase()
    await (process.argv.includes('--remove') ? remove() : seed())
  } catch (error) {
    console.error(`Sample listing seed failed: ${error.message}`)
    process.exitCode = 1
  } finally {
    await disconnectDatabase()
  }
}
