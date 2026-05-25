import { Loader2 } from 'lucide-react';
import { AGENT_IDENTITY } from '../../utils/sectionMeta';

/**
 * Parse **bold** markers in a message string into React elements.
 */
function renderMessage(text) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold text-gray-800">{part}</strong> : part
  );
}

/**
 * A single feed entry: agent avatar + name + narrated message + optional detail chips.
 */
export default function FeedEntry({ entry }) {
  const agent = AGENT_IDENTITY[entry.agentId];
  if (!agent) return null;

  const Icon = agent.icon;

  return (
    <div className="flex gap-2.5 py-2 px-1 feed-entry-animate">
      {/* Agent avatar */}
      <div
        className={`w-7 h-7 rounded-full ${agent.bgClass} flex items-center justify-center shrink-0 mt-0.5 ${
          entry.isActive ? 'agent-active-pulse' : ''
        }`}
      >
        <Icon className={`w-3.5 h-3.5 ${agent.textClass}`} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <span className={`text-xs font-semibold ${agent.nameClass}`}>{agent.shortName}</span>
        <p className="text-[11px] text-gray-600 leading-relaxed mt-0.5">
          {renderMessage(entry.message)}
        </p>

        {/* Detail chips */}
        {entry.details.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {entry.details.map((detail, i) => (
              <span
                key={i}
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-gray-50 text-gray-500 border border-gray-100"
              >
                {detail}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Active spinner */}
      {entry.isActive && (
        <div className="shrink-0 mt-1.5">
          <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin" />
        </div>
      )}
    </div>
  );
}
