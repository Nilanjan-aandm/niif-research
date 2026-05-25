import { Loader2 } from 'lucide-react';
import { AGENT_IDENTITY } from '../../utils/sectionMeta';

/**
 * Horizontal strip showing currently active agents as colored pills.
 * Only renders when at least one agent is active.
 */
export default function AgentStatusStrip({ agentStatuses }) {
  const activeAgents = Object.entries(agentStatuses)
    .filter(([, status]) => status === 'active')
    .map(([id]) => id);

  if (activeAgents.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-gray-100">
      {activeAgents.map((id) => {
        const agent = AGENT_IDENTITY[id];
        if (!agent) return null;
        return (
          <div
            key={id}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${agent.bgClass} text-[10px] font-medium ${agent.textClass}`}
          >
            <Loader2 className="w-3 h-3 animate-spin" />
            {agent.shortName}
          </div>
        );
      })}
    </div>
  );
}
