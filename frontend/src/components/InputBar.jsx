import { useState, useRef, useEffect } from 'react';
import { AlertTriangle, Send, Square } from 'lucide-react';

export default function InputBar({ onSend, loading, disabled, disabledReason }) {
  const [value, setValue] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px';
    }
  }, [value]);

  const handleSubmit = () => {
    const msg = value.trim();
    if (!msg || loading || disabled) return;
    onSend(msg);
    setValue('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-faint bg-surface-900/90 px-6 py-5 backdrop-blur">
      {disabledReason && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-warning/20 bg-warning/10 px-3 py-2">
          <AlertTriangle size={14} className="flex-shrink-0 text-warning" />
          <p className="text-sm text-amber-800">{disabledReason}</p>
        </div>
      )}
      <div className={`mx-auto flex max-w-4xl items-end gap-3 rounded-2xl border bg-white px-4 py-3 shadow-panel transition-all
        ${disabled ? 'border-slate-200 opacity-70' : 'border-faint focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10'}`}>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || loading}
          placeholder={disabled ? 'Conversation unavailable' : 'Send a message...'}
          rows={1}
          className="max-h-40 flex-1 resize-none overflow-y-auto bg-transparent py-1 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          onClick={handleSubmit}
          disabled={!value.trim() || loading || disabled}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-soft transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          title="Send message"
        >
          {loading ? <Square size={14} /> : <Send size={15} />}
        </button>
      </div>
      <p className="mx-auto mt-2 max-w-4xl pr-1 text-right text-[11px] font-mono text-slate-500">
        {loading ? 'Generating response...' : `${value.length} chars`}
      </p>
    </div>
  );
}
