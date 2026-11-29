"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { Bot, Loader2, MessageCircle, RotateCcw, Send, X } from "lucide-react"
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

type ChatMessage = { role: "user" | "assistant"; content: string }

const initialMessage: ChatMessage = {
  role: "assistant",
  content: "Bonjour, je suis l'assistant de Global Academy. Comment puis-je vous aider ?",
}

/* ------------------------------------------------------------------ */
/*  Small talk detection — skips RAG for greetings & thanks          */
/* ------------------------------------------------------------------ */

const SMALL_TALK_REGEX =
  /^(bonjour|salut|bonsoir|hello|hi|hey|coucou|merci|thanks|thank you|comment (ça va|allez[- ]vous)|ça va|good morning|good evening|good afternoon|au revoir|bye|à bientôt)\b[\s!?.]*$/i

function isSmallTalk(message: string): boolean {
  return SMALL_TALK_REGEX.test(message.trim())
}

function localAssistantReply(message: string): string {
  const normalized = message.toLowerCase()

  if (isSmallTalk(message)) {
    return "Bonjour, bienvenue à Global Academy. Je peux vous renseigner sur nos formations, les admissions, les short courses et les labs gratuits."
  }
  if (normalized.includes("formation") || normalized.includes("cours") || normalized.includes("programme")) {
    return "Global Academy propose des parcours en IA, coding, cloud, graphisme, bureautique, comptabilité et secrétariat, ainsi que des short courses et labs accessibles selon leur format. Consultez la page Formations pour découvrir le catalogue."
  }
  if (normalized.includes("inscri") || normalized.includes("admission")) {
    return "Pour vous inscrire, ouvrez la page Admissions ou utilisez le formulaire d’inscription. Votre demande est enregistrée dans Neon et un email de confirmation vous est envoyé après réception."
  }
  if (normalized.includes("lab") || normalized.includes("ollama") || normalized.includes("docker")) {
    return "Notre lab Docker et Ollama explique comment lancer un petit modèle de langage en local, avec une procédure CPU et GPU. Il est disponible gratuitement dans le blog, sans compte."
  }
  if (normalized.includes("contact") || normalized.includes("téléphone") || normalized.includes("email")) {
    return "Vous pouvez contacter Global Academy à contact@globalacademy.freelanceconnect.cm ou au +237 693 526 747."
  }

  return "Je suis actuellement en mode découverte et je peux déjà vous orienter vers les formations, les admissions, les short courses, les labs et les informations de contact de Global Academy."
}

/* ------------------------------------------------------------------ */
/*  Sound engine (Web Audio API – no asset files required)            */
/* ------------------------------------------------------------------ */

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioContext) audioContext = new Ctor()
  if (audioContext.state === "suspended") void audioContext.resume()
  return audioContext
}

type Note = {
  frequency: number
  delay: number
  duration: number
  gain?: number
  type?: OscillatorType
}

function playNotes(notes: Note[]) {
  const ctx = getAudioContext()
  if (!ctx) return
  const now = ctx.currentTime

  for (const note of notes) {
    const osc = ctx.createOscillator()
    const gainNode = ctx.createGain()

    osc.type = note.type ?? "sine"
    osc.frequency.setValueAtTime(note.frequency, now + note.delay)

    const peak = note.gain ?? 0.06
    gainNode.gain.setValueAtTime(0.0001, now + note.delay)
    gainNode.gain.exponentialRampToValueAtTime(peak, now + note.delay + 0.012)
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration)

    osc.connect(gainNode).connect(ctx.destination)
    osc.start(now + note.delay)
    osc.stop(now + note.delay + note.duration + 0.03)
  }
}

function playSentSound() {
  playNotes([
    { frequency: 660, delay: 0, duration: 0.09, type: "sine" },
    { frequency: 990, delay: 0.07, duration: 0.12, type: "sine" },
  ])
}

function playReceivedSound() {
  playNotes([
    { frequency: 880, delay: 0, duration: 0.1, type: "triangle" },
    { frequency: 587.33, delay: 0.09, duration: 0.16, type: "triangle" },
  ])
}

function playGreetingSound() {
  playNotes([
    { frequency: 523.25, delay: 0, duration: 0.11, type: "triangle" },
    { frequency: 659.25, delay: 0.09, duration: 0.11, type: "triangle" },
    { frequency: 783.99, delay: 0.18, duration: 0.22, type: "triangle" },
  ])
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function readResponse(payload: unknown): string | null {
  if (typeof payload === "string") return payload
  if (!payload || typeof payload !== "object") return null

  const data = payload as Record<string, unknown>

  if (typeof data.message === "string") return data.message
  if (typeof data.response === "string") return data.response
  if (typeof data.content === "string") return data.content

  const message = data.message as Record<string, unknown> | undefined
  if (message && typeof message.content === "string") return message.content

  const choices = data.choices as Array<Record<string, unknown>> | undefined
  const choiceMessage = choices?.[0]?.message as Record<string, unknown> | undefined
  return choiceMessage && typeof choiceMessage.content === "string" ? choiceMessage.content : null
}

function TypingAnimation() {
  return (
    <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3">
      <div className="flex gap-1">
        <span className="h-2 w-2 rounded-full bg-gold animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="h-2 w-2 rounded-full bg-gold animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="h-2 w-2 rounded-full bg-gold animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
      <span className="ml-2 text-sm text-muted-foreground animate-pulse">
        En train d&apos;écrire...
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const greetedRef = useRef(false)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, loading])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 96)}px`
    }
  }, [input])

  function toggleWidget() {
    if (open) {
      setOpen(false)
      return
    }
    if (!greetedRef.current) {
      greetedRef.current = true
      setMessages([initialMessage])
      playGreetingSound()
    }
    setOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = input.trim()
    if (!content || loading) return

    const nextMessages = [...messages, { role: "user" as const, content }]
    setMessages(nextMessages)
    setInput("")
    setError(null)
    setLoading(true)
    playSentSound()

    try {
      const baseUrl = process.env.NEXT_PUBLIC_CHAT_API_URL?.replace(/\/$/, "")
      let reply: string

      if (!baseUrl) {
        await new Promise((resolve) => window.setTimeout(resolve, 450))
        reply = localAssistantReply(content)
      } else {
        const isSimple = isSmallTalk(content)
        const endpoint = isSimple ? "/chat/prompt-only" : "/chat/safe"
        const response = await fetch(`${baseUrl}${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: nextMessages }),
        })

        if (!response.ok) throw new Error("Le service est momentanément indisponible.")
        const payload = await response.json()
        reply = readResponse(payload) ?? "La réponse du service est invalide."
      }

      setMessages((current) => [...current, { role: "assistant", content: reply }])
      playReceivedSound()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Une erreur est survenue. Veuillez réessayer.")
    } finally {
      setLoading(false)
    }
  }

  function clearConversation() {
    setMessages([initialMessage])
    setError(null)
  }

  return (
    <div className="fixed inset-x-2 bottom-2 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:gap-3">
      {open && (
        <section
          aria-label="Assistant Global Academy"
          className="flex h-[min(620px,calc(100dvh-5.5rem))] w-full max-w-[420px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:h-[min(620px,calc(100vh-7rem))] sm:w-[min(420px,calc(100vw-3rem))]"
        >
          <header className="flex items-center justify-between bg-forest px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-gold p-2 text-forest">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <p className="font-serif text-lg font-bold">Assistant Global Academy</p>
                <p className="flex items-center gap-1 text-xs text-white/70">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold animate-pulse" />
                  {loading ? "En train de répondre..." : process.env.NEXT_PUBLIC_CHAT_API_URL ? "En ligne" : "Mode découverte"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearConversation}
                aria-label="Effacer la conversation"
                className="rounded-md p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer le chatbot"
                className="rounded-md p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto bg-cream p-4" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "rounded-br-sm bg-forest text-white"
                      : "rounded-bl-sm border border-border bg-card text-foreground"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <div className="prose prose-sm max-w-none dark:prose-invert
                      prose-headings:text-foreground prose-headings:font-bold
                      prose-p:text-foreground prose-p:leading-6
                      prose-strong:text-foreground prose-strong:font-bold
                      prose-ul:list-disc prose-ul:pl-4 prose-ul:space-y-1
                      prose-li:text-foreground prose-li:leading-6
                      prose-hr:border-border">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    message.content
                  )}
                </div>
              </div>
            ))}

            {loading && <TypingAnimation />}

            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-border bg-card p-3">
            <label htmlFor="chatbot-message" className="sr-only">Votre message</label>
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                id="chatbot-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Écrivez votre message..."
                rows={1}
                className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                  }
                }}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                aria-label="Envoyer le message"
                className="rounded-xl bg-gold p-3 text-forest transition hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={toggleWidget}
        aria-expanded={open}
        aria-label={open ? "Fermer le chatbot" : "Ouvrir le chatbot"}
        className="group flex items-center gap-2 rounded-full bg-forest px-3 py-2.5 text-white shadow-lg transition hover:bg-forest-light sm:gap-3 sm:px-4 sm:py-3"
      >
        <span className="hidden text-sm font-bold sm:inline">Une question ?</span>
        <span className="rounded-full bg-gold p-2 text-forest">
          <MessageCircle className="h-5 w-5" />
        </span>
      </button>
    </div>
  )
}
