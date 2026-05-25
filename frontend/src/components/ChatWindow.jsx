import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import MessageBubble, { TypingIndicator, StreamingBubble } from './MessageBubble';
import InputBar from './InputBar';
import { conversationsApi, messagesApi, streamChat } from '../services/api';
import {
  AlertTriangle,
  ArchiveRestore,
  ChevronDown,
  Clock,
  Cpu,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Activity,
} from 'lucide-react';
import { formatLatency, formatTokens, timeAgo } from '../utils/format';

const PROVIDER_MODELS = {
  mock: 'mock-llm',
  anthropic: 'claude-haiku-4-5-20251001',
  openai: 'gpt-4.1-mini',
};

function EmptyChat({ onNew }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-grid-pattern bg-grid p-8">
      <div className="w-full max-w-xl rounded-3xl border border-faint bg-white p-10 text-center shadow-panel">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <MessageSquare size={30} />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-950">Start a Conversation</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-600">
          Use mock mode without API keys. Every request is logged with latency, tokens, status, and redacted previews.
        </p>
        <button onClick={onNew} className="btn-primary mt-7 inline-flex items-center gap-2">
          <Plus size={16} /> New Conversation
        </button>
      </div>
    </div>
  );
}

function MetaBar({ meta }) {
  if (!meta) return null;
  return (
    <div className="flex items-center gap-4 border-b border-faint bg-white px-6 py-2 text-[11px] font-mono text-slate-500">
      <span className="flex items-center gap-1"><Clock size={11} />{formatLatency(meta.latencyMs)}</span>
      <span className="flex items-center gap-1"><Cpu size={11} />{formatTokens(meta.totalTokens)} tokens</span>
      <span>{meta.model}</span>
      <span className="ml-auto">req:{meta.requestId?.slice(0, 8)}</span>
    </div>
  );
}

function StatusPill({ status }) {
  if (!status) return null;
  const classes = {
    active: 'border-success/20 bg-success/10 text-success',
    cancelled: 'border-warning/20 bg-warning/10 text-warning',
    archived: 'border-slate-300 bg-slate-100 text-slate-600',
  };
  return (
    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-mono font-medium ${classes[status] || classes.archived}`}>
      {status}
    </span>
  );
}

export default function ChatWindow({ onMessageSent }) {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [lastMeta, setLastMeta] = useState(null);
  const [error, setError] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState('mock');
  const [selectedModel, setSelectedModel] = useState('mock-llm');
  const messagesEndRef = useRef(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant' });
  }, []);

  const refreshConversation = useCallback(async () => {
    if (!conversationId) return null;
    const res = await conversationsApi.get(conversationId);
    setConversation(res.data);
    setMessages(res.data.messages || []);
    onMessageSent?.();
    return res.data;
  }, [conversationId, onMessageSent]);

  useEffect(() => {
    if (!conversationId) {
      setConversation(null);
      setMessages([]);
      return;
    }
    setFetching(true);
    setError(null);
    conversationsApi.get(conversationId)
      .then(res => {
        setConversation(res.data);
        setMessages(res.data.messages || []);
        const provider = res.data.provider || 'mock';
        setSelectedProvider(provider);
        setSelectedModel(res.data.model || PROVIDER_MODELS[provider] || 'mock-llm');
        setTimeout(() => scrollToBottom(false), 50);
      })
      .catch(err => { setError(err.message); setConversation(null); })
      .finally(() => setFetching(false));
  }, [conversationId, scrollToBottom]);

  useEffect(() => {
    const handleStatusUpdate = (event) => {
      if (event.detail?.id !== conversationId) return;
      setConversation(event.detail.conversation);
      setMessages(event.detail.conversation?.messages || []);
      onMessageSent?.();
    };
    const handleDeleted = (event) => {
      if (event.detail?.id !== conversationId) return;
      setConversation(null);
      setMessages([]);
      navigate('/chat');
    };

    window.addEventListener('conversation-status-updated', handleStatusUpdate);
    window.addEventListener('conversation-deleted', handleDeleted);
    return () => {
      window.removeEventListener('conversation-status-updated', handleStatusUpdate);
      window.removeEventListener('conversation-deleted', handleDeleted);
    };
  }, [conversationId, navigate, onMessageSent]);

  useEffect(() => { if (messages.length) scrollToBottom(); }, [messages.length, scrollToBottom]);

  const handleSend = async (text) => {
    if (!conversationId || loading || conversation?.status !== 'active') return;

    const optimisticUser = { id: `opt-${Date.now()}`, role: 'user', content: text, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, optimisticUser]);
    setLoading(true);
    setStreamingText('');
    setLastMeta(null);
    setError(null);

    streamChat({
      conversationId,
      message: text,
      provider: selectedProvider,
      model: selectedModel,
      onChunk: chunk => setStreamingText(t => t + chunk),
      onDone: result => {
        setStreamingText('');
        setMessages(prev => {
          const filtered = prev.filter(m => m.id !== optimisticUser.id);
          return [...filtered, result.userMessage, result.assistantMessage];
        });
        setLastMeta(result.meta);
        setLoading(false);
        onMessageSent?.();
      },
      onError: msg => {
        setStreamingText('');
        setLoading(false);
        setError(`LLM error: ${msg}`);
        toast.error(msg || 'Failed to get response');
        onMessageSent?.();
      },
    });
  };

  const handleNewConversation = async () => {
    try {
      const res = await conversationsApi.create({});
      navigate(`/chat/${res.data.id}`);
    } catch {
      toast.error('Failed to create conversation');
    }
  };

  const handleDeleteMessage = async (message) => {
    if (!message?.id || message.id.startsWith('opt-')) return;
    if (!window.confirm('Delete this message?')) return;

    try {
      await messagesApi.delete(message.id);
      await refreshConversation();
      toast.success('Message deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleProviderChange = (provider) => {
    setSelectedProvider(provider);
    setSelectedModel(PROVIDER_MODELS[provider] || 'mock-llm');
  };

  const handleResume = async () => {
    if (!conversationId) return;
    try {
      const res = await conversationsApi.resume(conversationId);
      setConversation(res.data);
      setMessages(res.data.messages || []);
      onMessageSent?.();
      toast.success('Conversation resumed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUnarchive = async () => {
    if (!conversationId) return;
    try {
      const res = await conversationsApi.unarchive(conversationId);
      setConversation(res.data);
      setMessages(res.data.messages || []);
      onMessageSent?.();
      toast.success('Conversation unarchived');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const isCancelled = conversation?.status === 'cancelled';
  const isArchived = conversation?.status === 'archived';
  const isDisabled = isCancelled || isArchived;
  const disabledReason = isCancelled
    ? 'This conversation is cancelled. Resume it to continue chatting.'
    : isArchived
    ? 'This conversation is archived. Unarchive it to continue.'
    : null;

  if (!conversationId) {
    return (
      <div className="flex flex-1 flex-col bg-surface-900">
        <EmptyChat onNew={handleNewConversation} />
      </div>
    );
  }

  if (fetching) {
    return (
      <div className="flex flex-1 items-center justify-center bg-surface-900">
        <div className="flex items-center gap-3 text-slate-500">
          <RefreshCw size={18} className="animate-spin text-blue-600" />
          <span className="text-sm">Loading conversation...</span>
        </div>
      </div>
    );
  }

  if (error && !conversation) {
    return (
      <div className="flex flex-1 items-center justify-center bg-surface-900">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-panel">
          <p className="mb-4 text-sm text-danger">{error}</p>
          <button onClick={() => navigate('/chat')} className="btn-ghost text-sm">Back to chat</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-surface-900">
      <div className="flex items-center justify-between gap-5 border-b border-faint bg-white px-6 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="max-w-md truncate text-base font-semibold text-slate-950">
              {conversation?.title || 'Conversation'}
            </h1>
            <StatusPill status={conversation?.status} />
          </div>
          <p className="mt-1 text-[11px] font-mono text-slate-500">
            {messages.length} messages
            {conversation?.updated_at && ` / ${timeAgo(conversation.updated_at)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <select
            value={selectedProvider}
            onChange={e => handleProviderChange(e.target.value)}
            disabled={loading}
            className="input w-32 py-2 text-xs"
            title="Provider"
          >
            <option value="mock">mock</option>
            <option value="anthropic">anthropic</option>
            <option value="openai">openai</option>
          </select>
          <select
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            disabled={loading}
            className="input w-56 py-2 text-xs"
            title="Model"
          >
            {selectedModel !== PROVIDER_MODELS[selectedProvider] && (
              <option value={selectedModel}>{selectedModel}</option>
            )}
            <option value={PROVIDER_MODELS[selectedProvider]}>{PROVIDER_MODELS[selectedProvider]}</option>
          </select>
        </div>
      </div>

      <MetaBar meta={lastMeta} />

      {isDisabled && (
        <div className="mx-6 mt-5 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 shadow-soft">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-amber-100 text-warning">
              <AlertTriangle size={17} />
            </div>
            <p className="text-sm font-medium text-amber-900">{disabledReason}</p>
          </div>
          {isCancelled && (
            <button onClick={handleResume} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-blue-700">
              <RotateCcw size={14} /> Resume
            </button>
          )}
          {isArchived && (
            <button onClick={handleUnarchive} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-blue-700">
              <ArchiveRestore size={14} /> Unarchive
            </button>
          )}
        </div>
      )}

      <div
        className="flex-1 space-y-5 overflow-y-auto px-6 py-6"
        onScroll={e => {
          const el = e.currentTarget;
          setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 120);
        }}
      >
        {messages.length === 0 && !loading && (
          <div className="flex h-full items-center justify-center text-center">
            <div className="rounded-3xl border border-faint bg-white p-8 shadow-panel">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Activity size={22} />
              </div>
              <p className="text-sm font-semibold text-slate-900">Ready for a logged inference.</p>
              <p className="mt-1 text-sm text-slate-500">Send a message and inspect the trace in Dashboard.</p>
            </div>
          </div>
        )}

        {messages.filter(m => m.role !== 'system').map(msg => (
          <MessageBubble key={msg.id} message={msg} onDelete={handleDeleteMessage} />
        ))}

        {loading && streamingText === '' && <TypingIndicator />}
        {streamingText !== '' && <StreamingBubble content={streamingText} />}

        {error && (
          <div className="flex justify-center">
            <div className="max-w-md rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-danger shadow-soft">
              {error}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {showScrollBtn && (
        <button
          onClick={() => scrollToBottom()}
          className="absolute bottom-28 right-8 flex h-9 w-9 items-center justify-center rounded-full border border-faint bg-white text-slate-500 shadow-panel transition-all hover:text-blue-600"
          title="Scroll to bottom"
        >
          <ChevronDown size={16} />
        </button>
      )}

      <InputBar onSend={handleSend} loading={loading} disabled={isDisabled} disabledReason={null} />
    </div>
  );
}
