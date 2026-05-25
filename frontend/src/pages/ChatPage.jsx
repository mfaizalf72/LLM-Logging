import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';

export default function ChatPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  return (
    <div className="flex h-screen overflow-hidden bg-surface-900">
      <Sidebar refreshTrigger={refreshTrigger} />
      <main className="flex-1 flex flex-col min-w-0 relative">
        <ChatWindow onMessageSent={() => setRefreshTrigger(t => t + 1)} />
      </main>
    </div>
  );
}
