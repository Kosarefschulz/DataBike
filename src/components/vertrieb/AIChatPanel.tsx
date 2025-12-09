'use client';

import { useState, useRef, useEffect } from 'react';
import { Shop, ChatMessage, PendingAction, AIChatResponse } from '@/types/shop';
import {
  X,
  Send,
  Loader2,
  Bot,
  User,
  AlertTriangle,
  CheckCircle,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import ConfirmModal from './ConfirmModal';

interface AIChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  shop: Shop | null;
  onShopUpdate?: () => void;
}

export default function AIChatPanel({ isOpen, onClose, shop, onShopUpdate }: AIChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initial greeting when panel opens with shop context
  useEffect(() => {
    if (isOpen && shop && messages.length === 0) {
      const greeting: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Hey! Du bist bei **${shop.name}** (${shop.stadtteil}). Wie lief der Termin?`,
        timestamp: new Date().toISOString()
      };
      setMessages([greeting]);
    }
  }, [isOpen, shop]);

  // Reset when shop changes
  useEffect(() => {
    if (shop) {
      setMessages([]);
      setPendingAction(null);
    }
  }, [shop?._id]);

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: inputValue,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputValue,
          conversationHistory: messages.map(m => ({ role: m.role, content: m.content })),
          shopContext: shop ? {
            id: shop._id,
            name: shop.name,
            typ: shop.typ,
            stadt: shop.stadt,
            stadtteil: shop.stadtteil,
            geschaeftsfuehrer: shop.geschaeftsfuehrer,
            marken: shop.marken,
            schwerpunkte: shop.schwerpunkte,
            bewertung: shop.bewertung,
            prioritaet: shop.prioritaet,
            vertrieb: shop.vertrieb
          } : null
        })
      });

      const data: AIChatResponse = await response.json();

      if (data.success) {
        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.response,
          timestamp: new Date().toISOString(),
          toolCalls: data.toolResults,
          pendingAction: data.pendingAction
        };

        setMessages(prev => [...prev, assistantMessage]);

        if (data.pendingAction) {
          setPendingAction(data.pendingAction);
        }
      } else {
        const errorMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Fehler: ${data.error || 'Unbekannter Fehler'}`,
          timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, errorMessage]);
      }
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Verbindungsfehler. Bitte versuche es erneut.',
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;

    setIsLoading(true);

    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmedAction: pendingAction
        })
      });

      const data = await response.json();

      const confirmMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.response || 'Aktion erfolgreich ausgefuehrt!',
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, confirmMessage]);
      setPendingAction(null);

      // Trigger shop update
      if (onShopUpdate) {
        onShopUpdate();
      }
    } catch {
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Fehler beim Ausfuehren der Aktion.',
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelAction = () => {
    setPendingAction(null);
    const cancelMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: 'Aktion abgebrochen. Was moechtest du stattdessen tun?',
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, cancelMessage]);
  };

  // Quick action buttons
  const quickActions = [
    { label: 'Interesse: Ja', action: 'Der Shop hat Interesse gezeigt.' },
    { label: 'Interesse: Nein', action: 'Der Shop hat kein Interesse.' },
    { label: 'Termin vereinbart', action: 'Ich habe einen Folgetermin vereinbart.' },
    { label: 'Dashboard', action: 'Zeig mir den aktuellen Stand.' }
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay for mobile */}
      <div
        className="fixed inset-0 bg-black/50 z-40 lg:hidden"
        onClick={onClose}
      />

      {/* Panel */}
      <div className={cn(
        "fixed right-0 top-0 h-full bg-white shadow-2xl z-50",
        "w-full sm:w-[450px]",
        "flex flex-col",
        "transform transition-transform duration-300",
        isOpen ? "translate-x-0" : "translate-x-full"
      )}>
        {/* Header */}
        <div className="bg-blue-600 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bot className="w-6 h-6" />
            <div>
              <h2 className="font-semibold">KI-Assistent</h2>
              {shop && (
                <p className="text-sm text-blue-200 truncate max-w-[200px]">
                  {shop.name}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-blue-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Actions */}
        {messages.length <= 1 && (
          <div className="p-3 border-b border-slate-200 bg-slate-50">
            <p className="text-xs text-slate-500 mb-2">Schnellauswahl:</p>
            <div className="flex flex-wrap gap-2">
              {quickActions.map((qa, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setInputValue(qa.action);
                  }}
                  className="text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-full hover:border-blue-300 hover:bg-blue-50 transition-colors"
                >
                  {qa.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-3",
                msg.role === 'user' ? "flex-row-reverse" : ""
              )}
            >
              {/* Avatar */}
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                msg.role === 'user' ? "bg-blue-600" : "bg-slate-200"
              )}>
                {msg.role === 'user' ? (
                  <User className="w-4 h-4 text-white" />
                ) : (
                  <Bot className="w-4 h-4 text-slate-600" />
                )}
              </div>

              {/* Message Content */}
              <div className={cn(
                "max-w-[80%] rounded-2xl px-4 py-2.5",
                msg.role === 'user'
                  ? "bg-blue-600 text-white rounded-tr-sm"
                  : "bg-slate-100 text-slate-800 rounded-tl-sm"
              )}>
                {/* Render markdown-like content */}
                <div className="text-sm whitespace-pre-wrap">
                  {msg.content.split('**').map((part, i) =>
                    i % 2 === 0 ? part : <strong key={i}>{part}</strong>
                  )}
                </div>

                {/* Tool Results */}
                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-200">
                    {msg.toolCalls.map((tc, idx) => (
                      <div key={idx} className="text-xs text-slate-500 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        {tc.name}
                      </div>
                    ))}
                  </div>
                )}

                {/* Pending Action Indicator */}
                {msg.pendingAction && (
                  <div className="mt-2 pt-2 border-t border-amber-200 flex items-center gap-1 text-amber-600">
                    <AlertTriangle className="w-3 h-3" />
                    <span className="text-xs">Bestaetigung erforderlich</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
                <Bot className="w-4 h-4 text-slate-600" />
              </div>
              <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-4 py-3">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="border-t border-slate-200 p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Wie lief der Termin?"
              className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              disabled={isLoading}
            />
            <button
              onClick={sendMessage}
              disabled={isLoading || !inputValue.trim()}
              className="px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Confirm Modal */}
      {pendingAction && (
        <ConfirmModal
          isOpen={!!pendingAction}
          action={pendingAction}
          onConfirm={handleConfirmAction}
          onCancel={handleCancelAction}
          isLoading={isLoading}
        />
      )}
    </>
  );
}
