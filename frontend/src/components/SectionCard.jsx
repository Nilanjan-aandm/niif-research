import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { RefreshCw, ChevronDown, ChevronUp, Pencil, Check, X, MessageSquare } from 'lucide-react';
import SourceCitations from './SourceCitations';
import { hasChanges } from '../utils/diffHighlight';
import { SECTION_META } from '../utils/sectionMeta';

export default function SectionCard({ section, onRegenerate, onRefine, onSaveEdit, loading, isRefining, isCollapsed, onToggleCollapse }) {
  const [localCollapsed, setLocalCollapsed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const cardRef = useRef(null);

  const collapsed = isCollapsed !== undefined ? isCollapsed : localCollapsed;
  const toggleCollapse = onToggleCollapse || (() => setLocalCollapsed((prev) => !prev));

  // Highlight on content change using DOM class (avoids setState in effect)
  useEffect(() => {
    if (section.previous_content && hasChanges(section.previous_content, section.content)) {
      cardRef.current?.classList.add('section-highlight');
      const timer = setTimeout(() => {
        cardRef.current?.classList.remove('section-highlight');
      }, 30000);
      return () => clearTimeout(timer);
    }
  }, [section.content, section.previous_content]);

  const meta = SECTION_META[section.section_id] || SECTION_META.company_overview;
  const Icon = meta.icon;

  const startEditing = () => {
    setEditContent(section.content);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setEditContent('');
  };

  const saveEdit = () => {
    if (editContent.trim() && editContent !== section.content) {
      onSaveEdit(section.section_id, editContent);
    }
    setEditing(false);
    setEditContent('');
  };

  const handleRegenerate = (e) => {
    e.stopPropagation();
    if (section.is_user_edited) {
      if (!window.confirm('This section has been manually edited. Regenerating will overwrite your changes. Continue?')) {
        return;
      }
    }
    onRegenerate(section.section_id);
  };

  // Auto-close feedback form when loading starts
  useEffect(() => {
    if (loading) setFeedbackOpen(false);
  }, [loading]);

  const submitFeedback = () => {
    if (!feedbackText.trim()) return;
    if (section.is_user_edited) {
      if (!window.confirm('This section has been manually edited. Refining will overwrite your changes. Continue?')) {
        return;
      }
    }
    onRefine(section.section_id, feedbackText.trim());
    setFeedbackText('');
    setFeedbackOpen(false);
  };

  return (
    <div
      ref={cardRef}
      id={`section-${section.section_id}`}
      className={`bg-white rounded-lg border border-gray-200 border-l-4 ${meta.borderClass} transition-all`}
    >
      {/* Header — always visible, clickable to toggle */}
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer select-none"
        onClick={toggleCollapse}
      >
        <div className="flex items-center gap-2.5">
          <div className={`w-7 h-7 rounded-md ${meta.iconBgClass} flex items-center justify-center shrink-0`}>
            <Icon className={`w-4 h-4 ${meta.iconTextClass}`} />
          </div>
          <h2 className="text-base font-semibold text-[#1a365d]">{section.title}</h2>
          {section.version > 1 && (
            <span className={`text-[10px] font-medium ${meta.badgeBgClass} ${meta.badgeTextClass} px-1.5 py-0.5 rounded`}>
              v{section.version}
            </span>
          )}
          {section.is_user_edited && (
            <span className="text-[10px] font-medium bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">
              Edited
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="relative group/edit">
            <button
              onClick={(e) => {
                e.stopPropagation();
                startEditing();
              }}
              disabled={loading || editing || isRefining}
              className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors disabled:opacity-50"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 text-[11px] text-white bg-gray-800 rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover/edit:opacity-100 transition-opacity">
              Edit section
            </span>
          </div>
          <div className="relative group/feedback">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFeedbackOpen(!feedbackOpen);
              }}
              disabled={loading || editing || isRefining}
              className={`p-1.5 rounded transition-colors disabled:opacity-50 ${feedbackOpen ? 'text-violet-600 bg-violet-50' : 'text-gray-400 hover:text-violet-600 hover:bg-violet-50'}`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 text-[11px] text-white bg-gray-800 rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover/feedback:opacity-100 transition-opacity">
              Revise with feedback
            </span>
          </div>
          <div className="relative group/regen">
            <button
              onClick={handleRegenerate}
              disabled={loading || isRefining}
              className="p-1.5 text-gray-400 hover:text-[#2b6cb0] hover:bg-blue-50 rounded transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefining ? 'animate-spin' : ''}`} />
            </button>
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 text-[11px] text-white bg-gray-800 rounded-md whitespace-nowrap opacity-0 pointer-events-none group-hover/regen:opacity-100 transition-opacity">
              Regenerate section
            </span>
          </div>
          {collapsed ? (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </div>

      {/* Per-section refining indicator */}
      {isRefining && (
        <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-2 text-sm text-violet-600 bg-violet-50/50">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>Refining this section...</span>
        </div>
      )}

      {/* Inline feedback area — outside collapsible body so it's always accessible */}
      {feedbackOpen && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <div className="mt-2">
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Describe what you'd like changed in this section..."
              className="w-full h-20 p-2.5 text-sm border border-gray-300 rounded-lg resize-y focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none"
              autoFocus
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  submitFeedback();
                }
              }}
            />
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[10px] text-gray-400">Ctrl+Enter to submit</span>
              <div className="flex gap-2">
                <button
                  onClick={() => { setFeedbackOpen(false); setFeedbackText(''); }}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
                <button
                  onClick={submitFeedback}
                  disabled={!feedbackText.trim()}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-violet-600 rounded-lg hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> Refine
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Body — collapsible with animation */}
      <div
        className={`section-body ${collapsed ? 'collapsed' : 'expanded'}`}
        style={{ maxHeight: collapsed ? 0 : 5000 }}
      >
        <div className="px-4 pb-4">
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full h-64 p-3 border border-gray-300 rounded-lg text-sm font-mono resize-y focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                autoFocus
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={cancelEditing}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
                <button
                  onClick={saveEdit}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-[#1a365d] rounded-lg hover:bg-[#2b6cb0] transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> Save
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="prose prose-sm max-w-none text-gray-700">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ children }) => (
                      <div className="overflow-x-auto">
                        <table>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {section.content}
                </ReactMarkdown>
              </div>
              <SourceCitations sources={section.sources} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
