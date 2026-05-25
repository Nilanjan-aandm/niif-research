import { useState } from 'react';
import { ChevronsUpDown, ChevronsDownUp } from 'lucide-react';
import SectionCard from './SectionCard';
import LoadingState from './LoadingState';
import { DEFAULT_SECTION_ORDER, SECTION_META } from '../utils/sectionMeta';

export default function ReportViewer({ sections, metadata, loading, agentProgress, refiningSections, status, onRegenerate, onRefine, onSaveEdit, templateSections, activityPanelOpen }) {
  const hasSections = Object.keys(sections).length > 0;
  const [collapsedSections, setCollapsedSections] = useState({});
  const sectionOrder = templateSections || DEFAULT_SECTION_ORDER;

  const toggleSection = (sectionId) => {
    setCollapsedSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const collapseAll = () => {
    const all = {};
    sectionOrder.forEach((id) => { all[id] = true; });
    setCollapsedSections(all);
  };

  const expandAll = () => {
    setCollapsedSections({});
  };

  if (!hasSections && !loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        <div className="text-center">
          <p className="text-4xl mb-3">📊</p>
          <p>Enter a company name and ticker to start research</p>
        </div>
      </div>
    );
  }

  if (loading && !hasSections) {
    return <LoadingState agentProgress={agentProgress} status={status} activityPanelOpen={activityPanelOpen} />;
  }

  return (
    <div>
      {/* Sticky Table of Contents */}
      {hasSections && (
        <div className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-sm border-b border-gray-200 -mx-4 px-4 py-2 mb-3 flex items-center gap-1">
          {sectionOrder.map((id) => {
            const section = sections[id];
            const meta = SECTION_META[id];
            const Icon = meta?.icon;
            const isReady = !!section;
            return (
              <button
                key={id}
                onClick={() => {
                  document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md transition-colors ${
                  isReady
                    ? 'text-gray-700 hover:bg-white hover:shadow-sm'
                    : 'text-gray-400 cursor-default'
                }`}
                disabled={!isReady}
              >
                <div className={`w-2 h-2 rounded-full shrink-0 ${isReady ? meta.dotClass : 'bg-gray-300'}`} />
                {Icon && <Icon className={`w-3 h-3 ${isReady ? meta.iconTextClass : 'text-gray-400'}`} />}
                <span className="hidden sm:inline">{section?.title || meta.label}</span>
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={expandAll}
              className="text-[10px] text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100"
              title="Expand all sections"
            >
              <ChevronsUpDown className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={collapseAll}
              className="text-[10px] text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100"
              title="Collapse all sections"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Section Cards */}
      <div className="space-y-3">
        {loading && refiningSections.size === 0 && <LoadingState agentProgress={agentProgress} status={status} />}
        {sectionOrder.map((id) => {
          const section = sections[id];
          if (!section) return null;
          return (
            <SectionCard
              key={id}
              section={section}
              onRegenerate={onRegenerate}
              onRefine={onRefine}
              onSaveEdit={onSaveEdit}
              loading={loading}
              isRefining={refiningSections.has(id)}
              isCollapsed={!!collapsedSections[id]}
              onToggleCollapse={() => toggleSection(id)}
            />
          );
        })}
      </div>
    </div>
  );
}
