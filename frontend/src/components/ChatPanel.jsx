import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import QuickPrompts from './QuickPrompts';

export default function ChatPanel({ chatMessages, onSendMessage, onRefine, loading, disabled }) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-2 mb-2 min-h-0">
        {chatMessages.map((msg, i) => (
          <div
            key={i}
            className={`text-sm rounded-lg p-2.5 ${
              msg.role === 'user'
                ? 'bg-blue-50 text-blue-900 ml-8'
                : 'bg-gray-50 text-gray-700 mr-8'
            }`}
          >
            {msg.role === 'assistant' ? (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
            ) : (
              msg.content
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick prompts — shown just above input when no messages */}
      {chatMessages.length === 0 && onRefine && (
        <div className="shrink-0 mb-2">
          <QuickPrompts onRefine={onRefine} disabled={disabled} inline />
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={disabled ? 'Start research first...' : 'Ask a follow-up question...'}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-50"
          disabled={loading || disabled}
        />
        <button
          type="submit"
          disabled={loading || disabled || !input.trim()}
          className="p-2 bg-[#1a365d] text-white rounded-lg hover:bg-[#2b6cb0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
