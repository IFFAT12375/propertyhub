import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import request from 'supertest'
import app from '../app.js'
import { buildOverpassQuery, parseOverpassElements } from '../services/places.service.js'

describe('nearby places', () => {
  it('builds one Overpass query covering every category around the point', () => {
    const query = buildOverpassQuery(31.515, 74.349)
    assert.match(query, /^\[out:json\]/)
    assert.match(query, /around:2000,31.515,74.349/)
    for (const tag of ['amenity~"^(school', 'hospital', 'supermarket', 'bus_stop', 'religion=muslim', 'leisure=park']) {
      assert.ok(query.includes(tag), `query should include ${tag}`)
    }
  })

  it('categorises, names, and de-duplicates OpenStreetMap elements', () => {
    const places = parseOverpassElements([
      { type: 'node', id: 1, lat: 31.51, lon: 74.34, tags: { amenity: 'school', name: 'City School' } },
      { type: 'way', id: 2, center: { lat: 31.512, lon: 74.341 }, tags: { amenity: 'school', name: 'City School' } },
      { type: 'node', id: 3, lat: 31.52, lon: 74.35, tags: { highway: 'bus_stop' } },
      { type: 'way', id: 4, center: { lat: 31.5, lon: 74.3 }, tags: { leisure: 'park' } },
      { type: 'node', id: 5, lat: 31.53, lon: 74.36, tags: { amenity: 'hospital', name: 'Services Hospital', 'name:en': 'Services Hospital Lahore' } },
      { type: 'node', id: 6, lat: 31.53, lon: 74.36, tags: { amenity: 'bench' } },
    ])

    assert.deepEqual(places.map(({ category, name }) => [category, name]), [
      ['education', 'City School'],
      ['transport', 'Bus stop'],
      ['health', 'Services Hospital Lahore'],
    ])
    assert.equal(places[0].id, 'node/1')
  })

  it('only looks up points inside Lahore', async () => {
    const response = await request(app).get('/api/v1/places/nearby?lat=24.86&lng=67.01')
    assert.equal(response.status, 400)
  })
})
