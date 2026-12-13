import { baseApi } from './baseApi.js'

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    askAssistant: builder.mutation({
      query: (messages) => ({ url: 'ai/chat', method: 'POST', body: { messages } }),
      transformResponse: (response) => response.data,
    }),
  }),
})

export const { useAskAssistantMutation } = aiApi
