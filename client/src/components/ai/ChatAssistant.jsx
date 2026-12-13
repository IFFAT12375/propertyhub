import { useCallback, useEffect, useRef, useState } from 'react'
import { openAssistantEvent } from '../../utils/assistant.js'
import { Bot, Mic, MicOff, Send, Sparkles, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import useSpeechRecognition from '../../hooks/useSpeechRecognition.js'
import { useAskAssistantMutation } from '../../services/api/aiApi.js'
import { apiErrorMessage } from '../../utils/apiErrors.js'
import FormattedReply from './FormattedReply.jsx'

const storageKey = 'propertyhub-assistant'
const suggestions = [
  'What should I check before paying token money?',
  'Show me apartments for rent in Gulberg under 1 lakh',
  'How does intiqal (mutation) work in Lahore?',
  'My tenant is not paying rent. What can I do?',
]
const languages = [
  { value: 'en-US', label: 'English' },
  { value: 'ur-PK', label: 'اردو' },
]

function loadConversation() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) ?? []
  } catch {
    return []
  }
}

function formatPrice(listing) {
  const value = listing.price >= 10_000_000
    ? `${(listing.price / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} crore`
    : listing.price >= 100_000
      ? `${(listing.price / 100_000).toFixed(2).replace(/\.?0+$/, '')} lakh`
      : listing.price.toLocaleString('en-PK')
  return `PKR ${value}${listing.priceFrequency ? `/${listing.priceFrequency}` : ''}`
}

function speak(text, lang) {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text.replace(/\*\*/g, '').replace(/\/properties\/\w+/g, ''))
  utterance.lang = lang
  window.speechSynthesis.speak(utterance)
}

export default function ChatAssistant() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(loadConversation)
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [voiceReplies, setVoiceReplies] = useState(false)
  const [lang, setLang] = useState('en-US')
  const [askAssistant, { isLoading }] = useAskAssistantMutation()
  const listRef = useRef(null)
  const inputRef = useRef(null)

  const handleTranscript = useCallback((transcript) => setInput(transcript), [])
  const speech = useSpeechRecognition({ lang, onTranscript: handleTranscript })

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-20)))
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, isLoading])

  // Other pages open the assistant with an optional question to pre-fill.
  useEffect(() => {
    function handleOpen(event) {
      setOpen(true)
      if (event.detail?.question) setInput(event.detail.question)
    }
    window.addEventListener(openAssistantEvent, handleOpen)
    return () => window.removeEventListener(openAssistantEvent, handleOpen)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [open])

  async function send(text) {
    const content = text.trim()
    if (!content || isLoading) return
    speech.stop()
    setError('')
    setInput('')
    const next = [...messages, { role: 'user', content }]
    setMessages(next)
    try {
      const result = await askAssistant(next.map(({ role, content: body }) => ({ role, content: body }))).unwrap()
      setMessages((current) => [...current, { role: 'assistant', content: result.reply, listings: result.listings }])
      if (voiceReplies) speak(result.reply, lang)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'The assistant could not answer. Please try again.'))
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    void send(input)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send(input)
    }
  }

  function clearConversation() {
    setMessages([])
    setError('')
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  return (
    <>
      <button
        type="button"
        className={`assistant-launcher${open ? ' assistant-launcher--hidden' : ''}`}
        onClick={() => setOpen(true)}
        aria-label="Open the AI property assistant"
      >
        <Sparkles size={20} />
        <span>Ask AI</span>
      </button>

      {open && (
        <section className="assistant" role="dialog" aria-label="AI property assistant">
          <header className="assistant__header">
            <div className="assistant__title">
              <span className="assistant__avatar"><Bot size={18} /></span>
              <div>
                <strong>PropertyHub Assistant</strong>
                <small>Real estate guidance for Lahore</small>
              </div>
            </div>
            <div className="assistant__tools">
              <select
                className="assistant__lang"
                value={lang}
                onChange={(event) => setLang(event.target.value)}
                aria-label="Voice language"
              >
                {languages.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <button
                type="button"
                className="assistant__icon-button"
                onClick={() => setVoiceReplies((value) => !value)}
                aria-pressed={voiceReplies}
                aria-label={voiceReplies ? 'Turn off spoken replies' : 'Read replies aloud'}
                title={voiceReplies ? 'Spoken replies on' : 'Spoken replies off'}
              >
                {voiceReplies ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
              <button type="button" className="assistant__icon-button" onClick={clearConversation} aria-label="Clear conversation" title="Clear conversation">
                <Trash2 size={17} />
              </button>
              <button type="button" className="assistant__icon-button" onClick={() => setOpen(false)} aria-label="Close assistant">
                <X size={18} />
              </button>
            </div>
          </header>

          <div className="assistant__messages" ref={listRef} aria-live="polite">
            {messages.length === 0 && (
              <div className="assistant__welcome">
                <p>Hi! Ask me about buying, renting, selling, documents, or property issues in Lahore. You can type or use the microphone.</p>
                <div className="assistant__suggestions">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => void send(suggestion)}>{suggestion}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((message, index) => (
              <div key={index} className={`assistant__message assistant__message--${message.role}`}>
                {message.role === 'assistant' ? <FormattedReply text={message.content} /> : <p>{message.content}</p>}
                {message.listings?.length > 0 && (
                  <ul className="assistant__listings">
                    {message.listings.map((listing) => (
                      <li key={listing.id}>
                        <Link to={`/properties/${listing.id}`} onClick={() => setOpen(false)}>
                          <strong>{listing.title}</strong>
                          <span>{listing.area} · {listing.bedrooms} bed · {formatPrice(listing)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {isLoading && <div className="assistant__message assistant__message--assistant assistant__typing" role="status">Thinking…</div>}
          </div>

          {(error || speech.error) && <p className="assistant__error" role="alert">{error || speech.error}</p>}

          <form className="assistant__composer" onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={2000}
              placeholder={speech.listening ? 'Listening…' : 'Ask about property in Lahore…'}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Message the assistant"
            />
            {speech.supported && (
              <button
                type="button"
                className={`assistant__icon-button assistant__mic${speech.listening ? ' assistant__mic--active' : ''}`}
                onClick={speech.listening ? speech.stop : speech.start}
                aria-label={speech.listening ? 'Stop voice input' : 'Speak your question'}
                title={speech.listening ? 'Stop listening' : 'Voice dictation'}
              >
                {speech.listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
            )}
            <button type="submit" className="assistant__send" disabled={!input.trim() || isLoading} aria-label="Send message">
              <Send size={17} />
            </button>
          </form>
          <p className="assistant__disclaimer">AI answers can be wrong. Confirm legal and financial decisions with a professional.</p>
        </section>
      )}
    </>
  )
}
