"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, MessageCircle, PhoneCall, Send, ShieldCheck } from "lucide-react";
import { WELCOME_MENU_TEXT, type BotSessionState } from "@/lib/whatsapp/bot-engine";

interface ChatMsg {
  id: string;
  sender: "user" | "bot";
  text: string;
  time: string;
  reportId?: string;
}

/**
 * Safely renders WhatsApp *bold* and `code` segments without dangerouslySetInnerHTML.
 */
function FormattedWhatsAppText({ text }: { text: string }) {
  const tokens = text.split(/(\*[^*\n]+\*|`[^`\n]+`|_[^_\n]+_)/g);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
          return <strong key={i}>{tok.slice(1, -1)}</strong>;
        }
        if (tok.startsWith("_") && tok.endsWith("_") && tok.length > 2) {
          return <em key={i}>{tok.slice(1, -1)}</em>;
        }
        if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
          return (
            <code key={i} className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px]">
              {tok.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </>
  );
}

export default function WhatsAppPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      sender: "bot",
      text: WELCOME_MENU_TEXT,
      time: "",
    },
  ]);
  const [state, setState] = useState<BotSessionState>({ step: "MENU" });
  const [quickReplies, setQuickReplies] = useState<string[]>(["1", "2", "3", "4"]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Set client timestamp after hydration to prevent SSR mismatch
  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === "welcome" && !m.time
          ? { ...m, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }
          : m
      )
    );
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || sending) return;
    setInput("");
    setSending(true);

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: msg, time: now },
    ]);

    try {
      const res = await fetch("/api/whatsapp/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, state }),
      });
      const json = await res.json();
      if (json?.ok && json.data) {
        setState(json.data.nextState);
        setQuickReplies(json.data.quickReplies ?? []);
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: "bot",
            text: json.data.text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            reportId: json.data.reportId,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "bot",
            text: json?.error?.message ?? "Sorry, something went wrong. Reply *Hi* to reset.",
            time: now,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `net-${Date.now()}`,
          sender: "bot",
          text: "Network error reaching Vendor Venture Bot. Please check connection and reply *Hi*.",
          time: now,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div className="mx-auto flex h-[640px] max-w-md flex-col overflow-hidden rounded-3xl border border-slate-700 bg-[#0B141A] text-white shadow-2xl">
          <div className="flex items-center gap-3 bg-[#202C33] px-4 py-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0B8F5A] text-sm font-extrabold">
              VV
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold">
                Vendor Venture Bot
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-[11px] text-emerald-300">LIVE 24/7 · Meta Cloud API Ready</div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#0B141A] p-4">
            <div className="mx-auto w-fit rounded-lg bg-[#182229] px-3 py-1 text-[10px] text-amber-200/80">
              End-to-end deterministic simulator powered by live Nagarbhavi OSM data
            </div>

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow ${
                    m.sender === "user"
                      ? "rounded-tr-sm bg-[#005C4B] text-white"
                      : "rounded-tl-sm bg-[#202C33] text-slate-100"
                  }`}
                >
                  <FormattedWhatsAppText text={m.text} />
                  {m.reportId && (
                    <Link
                      href={`/reports/${m.reportId}`}
                      className="mt-2 block rounded-lg bg-[#0B8F5A] px-3 py-1.5 text-center font-bold text-white hover:bg-[#087449]"
                    >
                      Open Full 8-Factor Report →
                    </Link>
                  )}
                  {m.time && (
                    <div className="mt-1 text-right text-[9px] text-slate-400">{m.time}</div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Vendor Venture is analyzing...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {quickReplies.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-white/5 bg-[#111B21] px-3 py-2">
              {quickReplies.map((qr) => (
                <button
                  key={qr}
                  onClick={() => sendMessage(qr)}
                  disabled={sending}
                  className="rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900"
                >
                  {qr}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 bg-[#202C33] p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="WhatsApp message input"
              placeholder='Type "Hi", 1, 2, 3, or amount...'
              className="flex-1 rounded-full bg-[#2A3942] px-4 py-2 text-xs text-white placeholder-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00A884] text-white transition hover:bg-[#008F6F] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <MessageCircle className="h-5 w-5 text-[#16A34A]" />
            Meta WhatsApp Cloud API Webhook
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Both this simulator and the production webhook share the exact same deterministic state
            machine in <code>src/lib/whatsapp/bot-engine.ts</code>, secured with{" "}
            <code>X-Hub-Signature-256</code> HMAC verification.
          </p>
          <div className="mt-4 space-y-2 rounded-xl bg-slate-900 p-4 font-mono text-[11px] text-emerald-300">
            <div>GET /api/whatsapp/webhook (hub.verify_token)</div>
            <div>POST /api/whatsapp/webhook (Cloud API messages)</div>
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li>• <strong>Option 1:</strong> Location → Category → Capital → Live 8-Factor Report</li>
            <li>• <strong>Option 2:</strong> Reverse Loan Calculator from Margin Capital</li>
            <li>• <strong>Option 3:</strong> 2026 Schemes (MUDRA Tarun Plus, PMEGP, PMFME)</li>
            <li>• <strong>Option 4:</strong> Help & web links</li>
          </ul>
        </div>

        <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white p-6 shadow-sm dark:border-emerald-900/50 dark:from-emerald-950/30 dark:to-[#101A1F]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0B8F5A]">
              <PhoneCall className="h-4 w-4" /> Coming Soon
            </span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              Roadmap
            </span>
          </div>
          <h2 className="mt-2 text-base font-extrabold text-slate-900 dark:text-white">
            Multilingual IVR Voice Support
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Speak or press keys to interact in <strong>Kannada, Hindi, Telugu, Tamil & Marathi</strong>.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            {[
              { n: "1", label: "Ask about business ideas", cls: "bg-orange-500" },
              { n: "2", label: "Check feasibility for your area", cls: "bg-[#0B8F5A]" },
              { n: "3", label: "Get market insights", cls: "bg-teal-600" },
            ].map((item) => (
              <div
                key={item.n}
                className="flex items-center gap-2.5 rounded-xl border border-[#E5EBE8] bg-white px-3 py-2 font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white ${item.cls}`}
                >
                  {item.n}
                </span>
                {item.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
