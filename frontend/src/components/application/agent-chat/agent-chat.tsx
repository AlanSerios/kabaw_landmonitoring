"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useTemplateCopy } from "@/components/foundations/template-copy/template-copy";
import { AgentComposer } from "@/components/application/agent-chat/agent-composer";
import { AgentMessage } from "@/components/application/agent-chat/agent-chat-message";
import { DemoTransport, SwitchingTransport } from "@/components/application/agent-chat/demo-transport";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { ArrowClockwise } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";

const ENDPOINT = "/api/chat";
const STORAGE_KEY = "kabaw:kabi-chat-messages";
const SUGGESTIONS = [
  "Explain my latest satellite readings",
  "What does NDWI tell me?",
  "How is a forecast different from an official warning?",
];

type Probe = { status: "checking" | "ready" | "unconfigured"; label: string | null; model: string | null };

export function AgentChat({
  className,
  contained = false,
  context = "",
  language = "en",
  title = "Kabi · Farm guide",
  resetNonce = 0,
  queuedPrompt = null,
}: {
  className?: string;
  contained?: boolean;
  /** Browser-local app data. The AI route never receives this context. */
  context?: string;
  language?: "en" | "tl";
  title?: string;
  resetNonce?: number;
  queuedPrompt?: { id: number; text: string } | null;
}) {
  const localize = useTemplateCopy();
  const [probe, setProbe] = useState<Probe>({ status: "checking", label: null, model: null });
  const [demo, setDemo] = useState(true);
  const [input, setInput] = useState("");
  const [restored, setRestored] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [transport] = useState(
    () => new SwitchingTransport(new DefaultChatTransport({ api: ENDPOINT }), new DemoTransport(context, language)),
  );
  const { messages, sendMessage, setMessages, status, stop, error } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";
  const lastAssistantText = useMemo(() => {
    const last = messages[messages.length - 1];
    return last?.role === "assistant"
      ? last.parts.filter((part) => part.type === "text").map((part) => part.text).join("")
      : "";
  }, [messages]);

  useEffect(() => {
    let cancelled = false;
    fetch(ENDPOINT, { method: "GET" })
      .then((response) => response.ok ? response.json() : { configured: false })
      .then((data: { configured?: boolean; providerLabel?: string; model?: string }) => {
        if (cancelled) return;
        const configured = data.configured === true;
        setProbe({ status: configured ? "ready" : "unconfigured", label: data.providerLabel ?? null, model: data.model ?? null });
        setDemo(!configured);
      })
      .catch(() => {
        if (!cancelled) {
          setProbe({ status: "unconfigured", label: null, model: null });
          setDemo(true);
        }
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed)) setMessages(parsed as UIMessage[]);
        }
      } catch {
        // A corrupt or blocked browser store should not keep the guide from opening.
      }
      setRestored(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [setMessages]);

  useEffect(() => {
    if (!restored || busy) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Chat still works for this visit when storage is unavailable.
    }
  }, [busy, messages, restored]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [busy, messages]);

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed }, { body: { demo } });
    setInput("");
  };

  const handledResetRef = useRef(0);
  useEffect(() => {
    if (!restored || !resetNonce || resetNonce === handledResetRef.current) return;
    handledResetRef.current = resetNonce;
    stop();
    setMessages([]);
    setInput("");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, [resetNonce, restored, setMessages, stop]);

  const handledPromptRef = useRef<number | null>(null);
  useEffect(() => {
    if (!restored || !queuedPrompt || busy) return;
    if (handledPromptRef.current === queuedPrompt.id) return;
    handledPromptRef.current = queuedPrompt.id;
    sendMessage({ text: queuedPrompt.text }, { body: { demo } });
  }, [busy, demo, queuedPrompt, restored, sendMessage]);

  return localize(
    <section
      aria-label="Kabi farm guide chat"
      className={cx(
        "flex w-full flex-col overflow-hidden bg-background-secondary-default",
        contained ? "h-[var(--template-preview-height)]" : "h-dvh",
        className,
      )}
    >
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-separator-border px-4">
        <div className="min-w-0">
          <h1 className="truncate text-headline-medium text-text-primary">{title}</h1>
          <p className="text-caption-1-regular text-text-secondary">
            {demo ? "Prepared KABAW guide · readings stay on this device" : `${probe.label ?? "AI guide"}${probe.model ? ` · ${probe.model}` : ""}`}
          </p>
        </div>
        <Button
          variant="secondary"
          size="small"
          leadingIcon={ArrowClockwise}
          onClick={() => setMessages([])}
          disabled={busy || messages.length === 0}
        >
          New chat
        </Button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto scroll-smooth">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-5 px-4 py-6">
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center gap-5 py-8 text-center">
              <div className="max-w-xl">
                <h2 className="text-title-2-medium text-text-primary">Ask about what KABAW shows</h2>
                <p className="mt-2 text-body-regular text-text-secondary">
                  Kabi can explain satellite indicators, observation dates, and weather information. It will say when a question needs information the app does not have.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => submit(suggestion)}
                    className="rounded-full border border-border-secondary bg-background-primary-default px-3 py-2 text-body-2-medium text-text-secondary transition-colors hover:border-accent-500 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <AgentMessage key={message.id} role={message.role} text={messageText(message)} />
            ))
          )}

          {busy && !lastAssistantText && <AgentThinking variant="wave" label="Checking the guide" className="px-1" />}
          {error && (
            <p role="alert" className="rounded-xl border border-status-danger/30 bg-status-danger/5 px-3 py-2 text-body-regular text-text-secondary">
              The reply did not load. Please try again.
            </p>
          )}
        </div>
      </div>

      <div className="shrink-0 px-3 pb-2">
        <div className="mx-auto w-full max-w-3xl">
          <AgentComposer
            value={input}
            onValueChange={setInput}
            onSubmit={() => submit(input)}
            onStop={stop}
            busy={busy}
            model={probe.model}
            provider={demo ? "Kabi local guide" : (probe.label ?? "AI guide")}
            messageCount={messages.length}
          />
        </div>
        <p className="mx-auto mt-2 max-w-3xl px-1 text-center text-caption-1-regular text-text-tertiary">
          Kabi does not diagnose disease or prescribe chemicals. Compare readings with your field observations and official advisories.
        </p>
      </div>
    </section>,
  );
}

function messageText(message: UIMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}
