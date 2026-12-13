export const openAssistantEvent = 'propertyhub:open-assistant'

export function openAssistant(question) {
  window.dispatchEvent(new CustomEvent(openAssistantEvent, { detail: { question } }))
}
