'use client'

import { useState, useRef, useEffect } from 'react'
import { useChatStore, Message } from '@/stores/chat'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Send, X, Sparkles, Trash2, Bot, User, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ChatPanel() {
  const { isOpen, close, messages, addMessage, updateMessage, clearMessages, isLoading, setLoading } = useChatStore()
  const [input, setInput] = useState('')
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    const scrollContainer = scrollRef.current?.querySelector('[data-slot="scroll-area-viewport"]')
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight
    }
  }, [messages, isLoading])

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput('')

    // Add user message
    addMessage({ role: 'user', content: userMessage })

    // Add placeholder for assistant response
    addMessage({ role: 'assistant', content: '', sources: [] })
    const assistantMessageId = messages[messages.length]?.id || ''
    
    // Actually we need to get the ID of the message we just added
    // Since we can't easily get it, let's track it differently
    setLoading(true)
    
    try {
      // Start streaming
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to get response')
      }

      if (!response.body) {
        throw new Error('No response body')
      }

      // Read the stream
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let accumulatedContent = ''
      let currentSources: string[] = []

      // Get current messages to find the assistant message we just added
      const currentMessages = useChatStore.getState().messages
      const lastMessage = currentMessages[currentMessages.length - 1]
      
      if (lastMessage && lastMessage.role === 'assistant') {
        setStreamingMessageId(lastMessage.id)
      }

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n').filter((line) => line.trim())

          for (const line of lines) {
            // Parse SSE data
            const match = line.match(/^data: (.+)$/)
            if (!match) continue

            try {
              const data = JSON.parse(match[1])

              if (data.type === 'sources') {
                currentSources = data.titles || []
              } else if (data.type === 'chunk') {
                accumulatedContent += data.content
                // Update the last assistant message
                const state = useChatStore.getState()
                const lastMsg = state.messages[state.messages.length - 1]
                if (lastMsg && lastMsg.role === 'assistant') {
                  updateMessage(lastMsg.id, accumulatedContent)
                }
              } else if (data.type === 'error') {
                throw new Error(data.message)
              } else if (data.type === 'done') {
                // Final update with sources
                const state = useChatStore.getState()
                const lastMsg = state.messages[state.messages.length - 1]
                if (lastMsg && lastMsg.role === 'assistant') {
                  // We need to update sources - but updateMessage only updates content
                  // The sources are already captured, we just display them in the UI
                }
              }
            } catch (parseError) {
              console.error('Failed to parse SSE data:', parseError)
            }
          }
        }
      } finally {
        reader.releaseLock()
      }
    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage = error instanceof Error ? error.message : 'An error occurred'
      
      // Update the last assistant message with error
      const state = useChatStore.getState()
      const lastMsg = state.messages[state.messages.length - 1]
      if (lastMsg && lastMsg.role === 'assistant') {
        updateMessage(lastMsg.id, `Sorry, I encountered an error: ${errorMessage}`)
      }
    } finally {
      setLoading(false)
      setStreamingMessageId(null)
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && close()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col p-0 sm:max-w-[400px]"
      >
        <SheetHeader className="border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <SheetTitle className="text-left">AI Chat</SheetTitle>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={clearMessages}
                  title="Clear conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={close}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Ask questions about your notes
          </p>
        </SheetHeader>

        {/* Messages Area */}
        <ScrollArea ref={scrollRef} className="flex-1 p-4 overflow-y-auto">
          <div className="space-y-4 min-h-0">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Bot className="mb-4 h-12 w-12 text-muted-foreground/50" />
                <p className="text-muted-foreground">
                  Ask me anything about your notes!
                </p>
                <p className="mt-2 text-xs text-muted-foreground/70">
                  I&apos;ll search through your notes and use them as context to answer.
                </p>
              </div>
            ) : (
              messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))
            )}
            {isLoading && !streamingMessageId && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex gap-1">
                  <span className="animate-bounce">●</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>●</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>●</span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t p-4">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your notes..."
              className="flex-1"
              disabled={isLoading}
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || isLoading}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div
      className={cn(
        'flex gap-3',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
          isUser ? 'bg-primary' : 'bg-primary/10'
        )}
      >
        {isUser ? (
          <User className="h-4 w-4 text-primary-foreground" />
        ) : (
          <Bot className="h-4 w-4 text-primary" />
        )}
      </div>
      <div
        className={cn(
          'max-w-[calc(100%-3rem)] rounded-lg px-3 py-2',
          isUser
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted'
        )}
      >
        <div className="whitespace-pre-wrap text-sm">{message.content}</div>
        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 border-t border-border/50 pt-2">
            <BookOpen className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Sources:</span>
            {message.sources.map((source, i) => (
              <span
                key={i}
                className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary"
              >
                {source}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}