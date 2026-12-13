import { useCallback, useEffect, useRef, useState } from 'react'

const SpeechRecognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : undefined

// Browser speech-to-text (Chrome, Edge, Safari). Runs in the browser, so it
// costs nothing and never sends audio to PropertyHub's server.
export default function useSpeechRecognition({ lang = 'en-US', onTranscript }) {
  const recognitionRef = useRef(null)
  const transcriptHandler = useRef(onTranscript)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    transcriptHandler.current = onTranscript
  }, [onTranscript])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  const start = useCallback(() => {
    if (!SpeechRecognition) return
    recognitionRef.current?.abort()
    const recognition = new SpeechRecognition()
    recognition.lang = lang
    recognition.interimResults = true
    recognition.continuous = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0].transcript).join('')
      transcriptHandler.current?.(transcript, event.results[event.results.length - 1].isFinal)
    }
    recognition.onerror = (event) => {
      setError(event.error === 'not-allowed'
        ? 'Microphone access was blocked. Allow it in your browser settings.'
        : 'Voice input stopped. Please try again.')
    }
    recognition.onend = () => setListening(false)
    setError('')
    setListening(true)
    recognition.start()
    recognitionRef.current = recognition
  }, [lang])

  const stop = useCallback(() => recognitionRef.current?.stop(), [])

  return { supported: Boolean(SpeechRecognition), listening, error, start, stop }
}
