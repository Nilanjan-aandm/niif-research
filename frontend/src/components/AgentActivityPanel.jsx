import { useEffect, useMemo, useRef } from 'react';
import { X, ChevronLeft, CheckCircle2 } from 'lucide-react';
import { deriveActivityState } from '../utils/activityHelpers';
import { buildFeedEntries, deriveAgentStatuses } from '../utils/feedTransformer';
import FeedEntry from './activity/FeedEntry';
import HandoffDivider from './activity/HandoffDivider';
import AgentStatusStrip from './activity/AgentStatusStrip';

/**
 * Right-side drawer showing a live agent activity feed.
 *
 * Props:
 *   activityLog: array of agent_activity WS messages
 *   open: boolean
 *   onClose: () => void
 *   companyName: string
 *   isMobile: boolean
 */
export default function AgentActivityPanel({ activityLog, open, onClose, companyName, isMobile }) {
  const activity = useMemo(() => deriveActivityState(activityLog), [activityLog]);
  const feedEntries = useMemo(() => buildFeedEntries(activityLog, companyName), [activityLog, companyName]);
  const agentStatuses = useMemo(() => deriveAgentStatuses(activityLog), [activityLog]);

  const feedEndRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const isAtBottomRef = useRef(true);

  // Track whether user is scrolled to the bottom
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 40;
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  // Auto-scroll to bottom on new entries (only if already at bottom)
  useEffect(() => {
    if (isAtBottomRef.current && feedEndRef.current) {
      feedEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [feedEntries.length]);

  if (!open) return null;

  const panelClass = isMobile
    ? 'fixed inset-0 z-50 bg-white flex flex-col activity-slide-in'
    : 'w-[380px] border-l border-gray-200 bg-white flex flex-col shrink-0 activity-slide-in';

  return (
    <div className={panelClass}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isMobile && (
              <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
                <ChevronLeft className="w-4 h-4 text-gray-500" />
              </button>
            )}
            <div>
              <h2 className="text-sm font-semibold text-gray-800">Agent Operations</h2>
              <p className="text-[10px] text-gray-400">
                {activity.isComplete ? 'Research complete' : 'Live activity feed'}
              </p>
            </div>
          </div>
          {!isMobile && (
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-gray-100 transition-colors"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          )}
        </div>

        {/* Simplified progress bar */}
        <div className="mt-2.5 h-1 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full progress-bar-fill"
            style={{ width: `${activity.overallProgress}%` }}
          />
        </div>
      </div>

      {/* Active agent status strip */}
      <AgentStatusStrip agentStatuses={agentStatuses} />

      {/* Scrollable feed */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 py-2">
        {feedEntries.length === 0 && (
          <div className="text-xs text-gray-400 text-center mt-8">
            Waiting for agents to start...
          </div>
        )}

        {feedEntries.map((entry) => {
          if (entry.type === 'handoff') {
            return <HandoffDivider key={entry.id} message={entry.message} />;
          }
          if (entry.type === 'completion') {
            return (
              <div key={entry.id} className="flex items-center gap-2 justify-center py-4 mt-2 feed-entry-animate">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span className="text-xs font-medium text-green-700">{entry.message}</span>
              </div>
            );
          }
          return <FeedEntry key={entry.id} entry={entry} />;
        })}

        <div ref={feedEndRef} />
      </div>
    </div>
  );
}
