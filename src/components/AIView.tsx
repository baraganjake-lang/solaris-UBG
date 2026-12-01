import {
  ArrowUp,
  Check,
  Copy,
  RotateCcw,
  Square,
} from 'lucide-react';
import {FormEvent, KeyboardEvent, useEffect, useRef, useState} from 'react';

type GeminiModel = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

interface AIMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  error?: boolean;
}

const STARTER_PROMPTS = [
  'Explain quantum tunneling in three sentences',
  'Write a clean debounce hook in TypeScript',
  'Compare TCP and UDP concisely',
  'Help me outline a 5-minute presentation',
];

export function AIView({authToken}: {authToken: string}) {
  const [model, setModel] = useState<GeminiModel>('gemini-3.1-flash-lite');
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || streaming) return;

    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const modelMsgId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const assistantMsg: AIMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, assistantMsg]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          model,
          messages: nextHistory.map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error('No response stream received.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine.startsWith('data:')) continue;
          const payload = trimmedLine.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payload) as {
              text?: string;
              error?: string;
            };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === modelMsgId
                    ? {...m, text: m.text + parsed.text}
                    : m,
                ),
              );
            }
          } catch (innerErr) {
            if (innerErr instanceof SyntaxError) continue;
            throw innerErr;
          }
        }
      }
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError') {
        return;
      }
      const errText =
        err instanceof Error ? err.message : 'Could not complete request.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === modelMsgId
            ? {
                ...m,
                text: m.text ? `${m.text}\n\n${errText}` : errText,
                error: true,
              }
            : m,
        ),
      );
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#080a09]/90 pt-14 md:pt-0">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#080a09] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-white">AI</h1>
          <div className="flex items-center rounded-md border border-white/[0.08] bg-white/[0.02] p-0.5">
            <button
              type="button"
              onClick={() => setModel('gemini-3.1-flash-lite')}
              disabled={streaming}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                model === 'gemini-3.1-flash-lite'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Flash Lite
            </button>
            <button
              type="button"
              onClick={() => setModel('gemini-4-hydrogen')}
              disabled={streaming}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                model === 'gemini-4-hydrogen'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Hydrogen
            </button>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              handleStop();
              setMessages([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </header>

      <div className="solaris-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col justify-center">
            <h2 className="text-lg font-semibold text-white">
              Ask anything
            </h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-left text-xs text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.05] hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg, idx) => {
              const isLastModel =
                msg.role === 'model' && idx === messages.length - 1;
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-xl border border-white/[0.08] bg-white/[0.06] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-white">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="group space-y-1.5">
                  <div
                    className={`text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.error ? 'text-red-300' : 'text-zinc-200'
                    }`}
                  >
                    {msg.text || (isLastModel && streaming ? '...' : '')}
                    {isLastModel && streaming && msg.text ? (
                      <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-zinc-400 align-middle" />
                    ) : null}
                  </div>
                  {msg.text && !(isLastModel && streaming) && (
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/[0.06] hover:text-zinc-200"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={scrollEndRef} />
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-white/[0.07] bg-[#080a09] px-4 py-3 sm:px-8">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2 focus-within:border-white/25"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message..."
            className="max-h-36 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          {streaming ? (
            <button
              type="button"
              onClick={handleStop}
              aria-label="Stop generating"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-black transition-colors hover:bg-zinc-200"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-black transition-colors hover:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-white"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
