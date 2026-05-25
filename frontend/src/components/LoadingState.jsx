import { Loader2 } from 'lucide-react';

export default function LoadingState({ agentProgress, status, activityPanelOpen = false }) {
  const agents = [
    { id: 'company_overview_agent', label: 'Company Overview' },
    { id: 'financial_snapshot_agent', label: 'Financial Snapshot' },
    { id: 'key_insights_agent', label: 'Key Insights & Risks' },
    { id: 'peer_comparison_agent', label: 'Peer Comparison' },
  ];

  // When the activity panel is open, show a simplified loading state
  if (activityPanelOpen) {
    return (
      <div className="space-y-4">
        {status && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
            <span>{status}</span>
          </div>
        )}
        {agents.map(({ id, label }) => {
          const progress = agentProgress[id];
          const isComplete = progress?.status === 'completed';
          const isRunning = progress?.status === 'running';
          return (
            <div key={id} className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center gap-3">
                {isComplete ? (
                  <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center">
                    <span className="text-green-600 text-xs">{'\u2713'}</span>
                  </div>
                ) : isRunning ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-gray-100" />
                )}
                <p className="text-sm font-medium text-gray-700">{label}</p>
              </div>
              {isRunning && (
                <div className="mt-3 space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-3 bg-gray-100 rounded animate-pulse" style={{ width: `${100 - i * 15}%` }} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {status && (
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
          <span>{status}</span>
        </div>
      )}

      {agents.map(({ id, label }) => {
        const progress = agentProgress[id];
        const isRunning = progress?.status === 'running';
        const isComplete = progress?.status === 'completed';

        return (
          <div key={id} className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              {isComplete ? (
                <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center">
                  <span className="text-green-600 text-xs">{'\u2713'}</span>
                </div>
              ) : isRunning ? (
                <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-gray-100" />
              )}
              <div>
                <p className="text-sm font-medium text-gray-700">{label}</p>
                {progress?.message && (
                  <p className="text-xs text-gray-400">{progress.message}</p>
                )}
              </div>
            </div>

            {isRunning && (
              <div className="mt-3 space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-3 bg-gray-100 rounded animate-pulse" style={{ width: `${100 - i * 15}%` }} />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
