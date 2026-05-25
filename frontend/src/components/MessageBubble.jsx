import { formatDate } from '../utils/format';
import { Bot, Trash2, User } from 'lucide-react';

export default function MessageBubble({ message, onDelete }) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  if (isSystem) return null;

  return (
    <div className={`flex gap-3 message-enter group/message ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full shadow-soft
        ${isUser ? 'bg-blue-600 text-white' : 'border border-faint bg-white text-slate-600'}`}>
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      <div className={`flex max-w-[76%] flex-col ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`rounded-2xl px-4 py-3 text-sm leading-6 shadow-soft whitespace-pre-wrap break-words
          ${isUser
            ? 'rounded-tr-md bg-blue-600 text-white'
            : 'rounded-tl-md border border-faint bg-white text-slate-800'
          }`}>
          {message.content}
        </div>
        <div className={`mt-1.5 flex items-center gap-2 px-1 opacity-0 transition-opacity group-hover/message:opacity-100 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
          <span className="text-[11px] font-mono text-slate-500">
            {formatDate(message.created_at)}
          </span>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-danger"
              title="Delete message"
            >
              <Trash2 size={12} />
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex gap-3 message-enter">
      <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-faint bg-white text-slate-600 shadow-soft">
        <Bot size={14} />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-faint bg-white px-4 py-3 shadow-soft">
        {[0,1,2].map(i => (
          <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.16}s` }} />
        ))}
      </div>
    </div>
  );
}

export function StreamingBubble({ content }) {
  return (
    <div className="flex gap-3 message-enter">
      <div className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-faint bg-white text-slate-600 shadow-soft">
        <Bot size={14} />
      </div>
      <div className="max-w-[76%]">
        <div className="rounded-2xl rounded-tl-md border border-faint bg-white px-4 py-3 text-sm leading-6 text-slate-800 shadow-soft whitespace-pre-wrap break-words">
          {content}
          <span className="ml-1 inline-block h-4 w-0.5 animate-pulse bg-blue-600 align-middle" />
        </div>
      </div>
    </div>
  );
}
