import { baseApi } from './baseApi.js'
import { normalizeProperty } from './normalizers.js'
import { fetchNearbyPlacesDirect } from '../../utils/overpass.js'

function withoutEmptyValues(values) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== '' && value !== undefined),
  )
}

export const propertiesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProperties: builder.query({
      query: (params = {}) => ({
        url: 'properties',
        params: withoutEmptyValues(params),
      }),
      transformResponse: (response) => ({
        ...response.data,
        properties: response.data.properties.map(normalizeProperty),
      }),
      providesTags: (result) => [
        { type: 'Properties', id: 'PUBLIC' },
        ...(result?.properties || []).map(({ id }) => ({ type: 'Properties', id })),
      ],
    }),
    getPropertyPins: builder.query({
      query: (params = {}) => ({
        url: 'properties/map',
        params: withoutEmptyValues(params),
      }),
      transformResponse: (response) => ({
        ...response.data,
        pins: response.data.pins.map((pin) => ({ ...pin, id: pin.id || String(pin._id) })),
      }),
      providesTags: [{ type: 'Properties', id: 'PUBLIC' }],
    }),
    getPropertyStats: builder.query({
      query: () => 'properties/stats',
      transformResponse: (response) => response.data,
      providesTags: [{ type: 'Properties', id: 'PUBLIC' }],
    }),
    getNearbyPlaces: builder.query({
      // Ask the API (cached server-side) first; if it cannot reach OpenStreetMap,
      // query Overpass straight from the browser.
      async queryFn({ latitude, longitude }, _api, _options, baseQuery) {
        const result = await baseQuery({
          url: 'places/nearby',
          params: { lat: latitude.toFixed(5), lng: longitude.toFixed(5) },
        })
        if (result.data) return { data: result.data.data }
        if (result.error?.status === 400 || result.error?.status === 429) return { error: result.error }
        try {
          return { data: await fetchNearbyPlacesDirect(latitude, longitude) }
        } catch {
          return {
            error: {
              status: 503,
              data: { error: { message: 'Nearby places could not be loaded right now. Please try again in a minute.' } },
            },
          }
        }
      },
      keepUnusedDataFor: 600,
    }),
    getProperty: builder.query({
      query: (id) => `properties/${id}`,
      transformResponse: (response) => normalizeProperty(response.data.property),
      providesTags: (_result, _error, id) => [{ type: 'Properties', id }],
    }),
    getSellerProperties: builder.query({
      query: (params = {}) => ({
        url: 'properties/mine',
        params: withoutEmptyValues(params),
      }),
      transformResponse: (response) => ({
        ...response.data,
        properties: response.data.properties.map(normalizeProperty),
      }),
      providesTags: (result) => [
        { type: 'Properties', id: 'SELLER' },
        ...(result?.properties || []).map(({ id }) => ({ type: 'Properties', id })),
      ],
    }),
    getSellerProperty: builder.query({
      query: (id) => `properties/mine/${id}`,
      transformResponse: (response) => normalizeProperty(response.data.property),
      providesTags: (_result, _error, id) => [{ type: 'Properties', id }],
    }),
    createProperty: builder.mutation({
      query: (body) => ({ url: 'properties', method: 'POST', body }),
      transformResponse: (response) => normalizeProperty(response.data.property),
      invalidatesTags: [{ type: 'Properties', id: 'SELLER' }, { type: 'Properties', id: 'PUBLIC' }],
    }),
    updateProperty: builder.mutation({
      query: ({ id, body }) => ({ url: `properties/${id}`, method: 'PATCH', body }),
      transformResponse: (response) => normalizeProperty(response.data.property),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Properties', id },
        { type: 'Properties', id: 'SELLER' },
        { type: 'Properties', id: 'PUBLIC' },
      ],
    }),
    updateAvailability: builder.mutation({
      query: ({ id, availabilityStatus }) => ({
        url: `properties/${id}/availability`,
        method: 'PATCH',
        body: { availabilityStatus },
      }),
      transformResponse: (response) => normalizeProperty(response.data.property),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Properties', id },
        { type: 'Properties', id: 'SELLER' },
        { type: 'Properties', id: 'PUBLIC' },
      ],
    }),
    deletePropertyImage: builder.mutation({
      query: ({ id, filename }) => ({
        url: `properties/${id}/images/${encodeURIComponent(filename)}`,
        method: 'DELETE',
      }),
      transformResponse: (response) => normalizeProperty(response.data.property),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Properties', id }, { type: 'Properties', id: 'SELLER' }],
    }),
    archiveProperty: builder.mutation({
      query: (id) => ({ url: `properties/${id}`, method: 'DELETE' }),
      transformResponse: (response) => normalizeProperty(response.data.property),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Properties', id },
        { type: 'Properties', id: 'SELLER' },
        { type: 'Properties', id: 'PUBLIC' },
      ],
    }),
  }),
})

export const {
  useArchivePropertyMutation,
  useCreatePropertyMutation,
  useDeletePropertyImageMutation,
  useGetNearbyPlacesQuery,
  useGetPropertiesQuery,
  useGetPropertyPinsQuery,
  useGetPropertyQuery,
  useGetPropertyStatsQuery,
  useGetSellerPropertiesQuery,
  useGetSellerPropertyQuery,
  useUpdateAvailabilityMutation,
  useUpdatePropertyMutation,
} = propertiesApi
