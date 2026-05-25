import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Archive,
  ArchiveRestore,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { conversationsApi } from '../services/api';
import { timeAgo, truncate } from '../utils/format';

function StatusDot({ status }) {
  const color = {
    active: 'bg-success shadow-[0_0_0_3px_rgba(22,163,74,0.14)]',
    cancelled: 'bg-warning shadow-[0_0_0_3px_rgba(217,119,6,0.16)]',
    archived: 'bg-slate-400 shadow-[0_0_0_3px_rgba(148,163,184,0.14)]',
  };
  return <span className={`mt-1.5 inline-block h-2 w-2 flex-shrink-0 rounded-full ${color[status] || 'bg-slate-400'}`} />;
}

function MenuButton({ children, icon: Icon, tone = 'neutral', onClick }) {
  const tones = {
    neutral: 'text-slate-700 hover:bg-slate-100 hover:text-slate-950',
    warning: 'text-amber-700 hover:bg-amber-50 hover:text-amber-800',
    success: 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800',
    accent: 'text-blue-700 hover:bg-blue-50 hover:text-blue-800',
    danger: 'text-red-600 hover:bg-red-50 hover:text-red-700',
  };

  return (
    <button
      onClick={e => { e.stopPropagation(); onClick?.(); }}
      className={`flex w-full items-center gap-2 px-3 py-2 text-xs font-medium transition-colors ${tones[tone]}`}
    >
      <Icon size={13} />
      {children}
    </button>
  );
}

function ConversationItem({
  conv,
  isActive,
  menuOpen,
  onMenuOpen,
  onMenuClose,
  onCancel,
  onResume,
  onArchive,
  onUnarchive,
  onDelete,
}) {
  const navigate = useNavigate();
  return (
    <div
      className={`relative group mb-1 flex cursor-pointer items-start gap-3 rounded-xl px-3 py-3 transition-all ${
        isActive
          ? 'border border-blue-200 bg-sidebar-700 shadow-soft'
          : 'border border-transparent hover:border-blue-100 hover:bg-sidebar-600'
      }`}
      onClick={() => navigate(`/chat/${conv.id}`)}
    >
      <StatusDot status={conv.status} />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-semibold leading-tight ${isActive ? 'text-blue-900' : 'text-slate-800'}`}>
          {truncate(conv.title, 34)}
        </p>
        <p className="mt-1 text-[11px] font-mono text-slate-500">
          {timeAgo(conv.updated_at)} / {conv.message_count || 0} msg
        </p>
      </div>
      <button
        onClick={e => { e.stopPropagation(); onMenuOpen(); }}
        className="mt-0.5 flex-shrink-0 rounded-lg p-1 text-slate-500 opacity-0 transition-all hover:bg-white hover:text-slate-900 hover:shadow-sm group-hover:opacity-100"
        title="Conversation actions"
      >
        <MoreHorizontal size={15} />
      </button>
      {menuOpen && (
        <div className="absolute right-3 top-10 z-50 w-44 overflow-hidden rounded-xl border border-faint bg-white shadow-panel animate-fade-in" onMouseLeave={onMenuClose}>
          {conv.status === 'active' && (
            <MenuButton icon={XCircle} tone="warning" onClick={() => { onCancel(conv.id); onMenuClose(); }}>Cancel</MenuButton>
          )}
          {conv.status === 'cancelled' && (
            <MenuButton icon={RotateCcw} tone="success" onClick={() => { onResume(conv.id); onMenuClose(); }}>Resume</MenuButton>
          )}
          {conv.status !== 'archived' && (
            <MenuButton icon={Archive} onClick={() => { onArchive(conv.id); onMenuClose(); }}>Archive</MenuButton>
          )}
          {conv.status === 'archived' && (
            <MenuButton icon={ArchiveRestore} tone="accent" onClick={() => { onUnarchive(conv.id); onMenuClose(); }}>Unarchive</MenuButton>
          )}
          <div className="border-t border-faint" />
          <MenuButton icon={Trash2} tone="danger" onClick={() => { onDelete(conv.id); onMenuClose(); }}>Delete</MenuButton>
        </div>
      )}
    </div>
  );
}

function Group({ title, children }) {
  return (
    <div className="mb-4">
      <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{title}</p>
      {children}
    </div>
  );
}

export default function Sidebar({ refreshTrigger }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { conversationId } = useParams();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(null);
  const [creating, setCreating] = useState(false);

  const fetch = async () => {
    try {
      const res = await conversationsApi.list();
      setConversations(res.data || []);
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, [refreshTrigger]);
  useEffect(() => {
    fetch();
    const t = setInterval(fetch, 10000);
    return () => clearInterval(t);
  }, []);

  const handleNew = async () => {
    setCreating(true);
    try {
      const res = await conversationsApi.create({ title: 'New Conversation' });
      setConversations(p => [res.data, ...p]);
      navigate(`/chat/${res.data.id}`);
    } catch { toast.error('Failed to create conversation'); }
    finally { setCreating(false); }
  };

  const handleCancel = async id => {
    try {
      const res = await conversationsApi.cancel(id);
      setConversations(p => p.map(c => c.id === id ? res.data : c));
      window.dispatchEvent(new CustomEvent('conversation-status-updated', { detail: { id, conversation: res.data } }));
      toast.success('Conversation cancelled');
    } catch(e) { toast.error(e.message); }
  };

  const handleResume = async id => {
    try {
      const res = await conversationsApi.resume(id);
      setConversations(p => p.map(c => c.id === id ? res.data : c));
      window.dispatchEvent(new CustomEvent('conversation-status-updated', { detail: { id, conversation: res.data } }));
      toast.success('Conversation resumed');
    } catch(e) { toast.error(e.message); }
  };

  const handleArchive = async id => {
    try {
      const res = await conversationsApi.archive(id);
      setConversations(p => p.map(c => c.id === id ? res.data : c));
      window.dispatchEvent(new CustomEvent('conversation-status-updated', { detail: { id, conversation: res.data } }));
      toast.success('Archived');
    } catch(e) { toast.error(e.message); }
  };

  const handleUnarchive = async id => {
    try {
      const res = await conversationsApi.unarchive(id);
      setConversations(p => p.map(c => c.id === id ? res.data : c));
      window.dispatchEvent(new CustomEvent('conversation-status-updated', { detail: { id, conversation: res.data } }));
      toast.success('Unarchived');
    } catch(e) { toast.error(e.message); }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;

    try {
      await conversationsApi.delete(id);
      setConversations(p => p.filter(c => c.id !== id));
      if (conversationId === id) navigate('/chat');
      window.dispatchEvent(new CustomEvent('conversation-deleted', { detail: { id } }));
      toast.success('Conversation deleted');
    } catch(e) { toast.error(e.message); }
  };

  const active = conversations.filter(c => c.status === 'active');
  const history = conversations.filter(c => c.status === 'cancelled');
  const archived = conversations.filter(c => c.status === 'archived');
  const onChat = location.pathname.startsWith('/chat');
  const onDash = location.pathname === '/dashboard';

  return (
    <aside className="flex h-full w-[280px] flex-col border-r border-slate-200 bg-sidebar-900 text-slate-900 shadow-soft select-none">
      <div className="border-b border-slate-200 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-soft">
            <Activity size={19} />
          </div>
          <div>
            <p className="text-base font-semibold leading-none text-slate-950">InferenceIQ</p>
            <p className="mt-1 text-[11px] font-mono text-slate-500">LLM Observability Platform</p>
          </div>
        </div>
      </div>

      <div className="px-3 py-4">
        <Link to="/chat" className={`mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${onChat ? 'border border-blue-200 bg-sidebar-700 text-blue-800 shadow-soft' : 'border border-transparent text-slate-600 hover:border-blue-100 hover:bg-sidebar-600 hover:text-slate-950'}`}>
          <MessageSquare size={16} /> Chat
        </Link>
        <Link to="/dashboard" className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${onDash ? 'border border-blue-200 bg-sidebar-700 text-blue-800 shadow-soft' : 'border border-transparent text-slate-600 hover:border-blue-100 hover:bg-sidebar-600 hover:text-slate-950'}`}>
          <Activity size={16} /> Dashboard
        </Link>
      </div>

      <div className="border-b border-slate-200 px-3 pb-4">
        <button onClick={handleNew} disabled={creating}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
          <Plus size={15} />{creating ? 'Creating...' : 'New Conversation'}
        </button>
      </div>

      <div className="sidebar-scroll flex-1 overflow-y-auto px-3 py-4">
        {loading ? (
          <div className="space-y-2">
            {[1,2,3].map(i => <div key={i} className="h-14 rounded-xl bg-white/70 animate-pulse" />)}
          </div>
        ) : conversations.length === 0 ? (
          <div className="pt-12 text-center">
            <MessageSquare size={24} className="mx-auto mb-3 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">No conversations yet.</p>
            <p className="mt-1 text-xs text-slate-500">Start with mock mode.</p>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <Group title="Active">
                {active.map(conv => (
                  <ConversationItem key={conv.id} conv={conv} isActive={conv.id === conversationId}
                    menuOpen={menuOpen === conv.id} onMenuOpen={() => setMenuOpen(conv.id)}
                    onMenuClose={() => setMenuOpen(null)} onCancel={handleCancel} onResume={handleResume}
                    onArchive={handleArchive} onUnarchive={handleUnarchive} onDelete={handleDelete} />
                ))}
              </Group>
            )}
            {history.length > 0 && (
              <Group title="History / Cancelled">
                {history.map(conv => (
                  <ConversationItem key={conv.id} conv={conv} isActive={conv.id === conversationId}
                    menuOpen={menuOpen === conv.id} onMenuOpen={() => setMenuOpen(conv.id)}
                    onMenuClose={() => setMenuOpen(null)} onCancel={handleCancel} onResume={handleResume}
                    onArchive={handleArchive} onUnarchive={handleUnarchive} onDelete={handleDelete} />
                ))}
              </Group>
            )}
            {archived.length > 0 && (
              <Group title="Archived">
                {archived.map(conv => (
                  <ConversationItem key={conv.id} conv={conv} isActive={conv.id === conversationId}
                    menuOpen={menuOpen === conv.id} onMenuOpen={() => setMenuOpen(conv.id)}
                    onMenuClose={() => setMenuOpen(null)} onCancel={handleCancel} onResume={handleResume}
                    onArchive={handleArchive} onUnarchive={handleUnarchive} onDelete={handleDelete} />
                ))}
              </Group>
            )}
          </>
        )}
      </div>

      <div className="border-t border-slate-200 px-5 py-4">
        <p className="text-[11px] font-mono text-slate-500">{conversations.length} conversation{conversations.length !== 1 ? 's' : ''}</p>
      </div>
    </aside>
  );
}
