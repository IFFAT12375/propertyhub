import { baseApi } from './baseApi.js'
import { normalizeProperty } from './normalizers.js'

export const recommendationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRecommendations: builder.query({
      query: (limit = 12) => ({ url: 'recommendations', params: { limit } }),
      transformResponse: (response) => ({
        personalized: response.data.personalized,
        recommendations: response.data.recommendations.map((item) => ({
          ...item,
          property: normalizeProperty(item.property),
        })),
      }),
      providesTags: ['Recommendations'],
    }),
    getPreferences: builder.query({
      query: () => 'recommendations/preferences',
      transformResponse: (response) => response.data.preferences,
      providesTags: ['Preferences'],
    }),
    updatePreferences: builder.mutation({
      query: (body) => ({ url: 'recommendations/preferences', method: 'PATCH', body }),
      transformResponse: (response) => response.data.preferences,
      invalidatesTags: ['Preferences', 'Recommendations'],
    }),
  }),
})

export const {
  useGetPreferencesQuery,
  useGetRecommendationsQuery,
  useUpdatePreferencesMutation,
} = recommendationsApi
