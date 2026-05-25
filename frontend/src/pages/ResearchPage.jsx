import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3, Wifi, WifiOff,
  PanelLeftOpen, PanelLeftClose,
  Search, Upload, Filter, Menu,
  ChevronUp, ChevronDown, MessageSquare,
  CircleHelp, Eye,
} from 'lucide-react';
import useResearch from '../hooks/useResearch';
import InputPanel from '../components/InputPanel';
import FileUpload from '../components/FileUpload';
import SourceConfigPanel from '../components/SourceConfigPanel';
import QuickPrompts from '../components/QuickPrompts';
import ReportViewer from '../components/ReportViewer';
import ChatPanel from '../components/ChatPanel';
import ExportButton from '../components/ExportButton';
import HelpGuide from '../components/HelpGuide';
import AgentActivityPanel from '../components/AgentActivityPanel';

export default function ResearchPage() {
  const {
    sessionId,
    sections,
    metadata,
    loading,
    error,
    status,
    chatMessages,
    agentProgress,
    refiningSections,
    connected,
    templateSections,
    activityLog,
    activityPanelOpen,
    setActivityPanelOpen,
    companyName,
    startResearch,
    sendFollowUp,
    regenerateSection,
    refineSection,
    saveSection,
  } = useResearch();

  const [sourceConfig, setSourceConfig] = useState(null);
  // null = auto mode (sidebar open when no sections & desktop, closed otherwise)
  // true/false = user manually toggled
  const [sidebarForceState, setSidebarForceState] = useState(null);
  const [chatHeight, setChatHeight] = useState(240);
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [showHelp, setShowHelp] = useState(false);

  const handleSectionRefine = useCallback((sectionId, feedback) => {
    refineSection(feedback, sectionId);
  }, [refineSection]);

  const hasSections = Object.keys(sections).length > 0;
  const sidebarOpen = sidebarForceState !== null ? sidebarForceState : (!hasSections && !isMobile);
  const sidebarIsOverlay = hasSections || isMobile;

  // Track viewport width for responsive behavior
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Chat panel drag handler
  const handleDragStart = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
    document.body.classList.add('dragging');
    const startY = e.clientY;
    const startHeight = chatHeight;

    const handleMouseMove = (moveEvent) => {
      const delta = startY - moveEvent.clientY;
      const newHeight = Math.min(Math.max(startHeight + delta, 120), window.innerHeight * 0.6);
      setChatHeight(newHeight);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.body.classList.remove('dragging');
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [chatHeight]);

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-[#1a365d] text-white px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {/* Mobile hamburger menu */}
          {!sidebarOpen && isMobile && (
            <button
              onClick={() => setSidebarForceState(true)}
              className="p-1.5 rounded hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <BarChart3 className="w-5 h-5" />
          <h1 className="text-base font-semibold">AI Investment Research Assistant</h1>
        </div>
        <div className="flex items-center gap-3">
          {sessionId && (
            <div className="flex items-center gap-1.5 text-xs text-blue-200">
              {connected ? (
                <Wifi className="w-3.5 h-3.5 text-green-300" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-red-300" />
              )}
              <span className="hidden sm:inline">{connected ? 'Connected' : 'Disconnected'}</span>
            </div>
          )}
          <ExportButton sessionId={sessionId} disabled={!hasSections || loading} />
          <button
            onClick={() => setActivityPanelOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activityPanelOpen
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
            title="Behind the Scenes"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Behind the Scenes</span>
          </button>
          <button
            onClick={() => setShowHelp(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
            title="Help guide"
          >
            <CircleHelp className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Help</span>
          </button>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 text-red-700 text-sm px-6 py-2 border-b border-red-100">
          {error}
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* Icon rail — visible when sidebar is collapsed (desktop only) */}
        {!sidebarOpen && !isMobile && (
          <div className="w-12 border-r border-gray-200 bg-white flex flex-col items-center py-3 gap-2 shrink-0">
            <button
              onClick={() => setSidebarForceState(true)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4 text-gray-500" />
            </button>
            <div className="w-6 border-t border-gray-200 my-1" />
            <button
              onClick={() => setSidebarForceState(true)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title="Research settings"
            >
              <Search className="w-4 h-4 text-gray-500" />
            </button>
            <button
              onClick={() => setSidebarForceState(true)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title="Upload documents"
            >
              <Upload className="w-4 h-4 text-gray-500" />
            </button>
            <button
              onClick={() => setSidebarForceState(true)}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
              title="Source configuration"
            >
              <Filter className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        )}

        {/* Sidebar — full width panel */}
        {sidebarOpen && (
          <>
            {/* Backdrop overlay when sidebar is in overlay mode */}
            {sidebarIsOverlay && (
              <div
                className="fixed inset-0 bg-black/20 z-30 sidebar-backdrop"
                onClick={() => setSidebarForceState(false)}
              />
            )}
            <aside
              className={`${
                sidebarIsOverlay
                  ? 'fixed left-0 top-[49px] bottom-0 z-40 shadow-xl sidebar-overlay'
                  : 'relative'
              } w-72 border-r border-gray-200 bg-white p-4 flex flex-col gap-4 overflow-y-auto shrink-0`}
            >
              {/* Sidebar header with close button */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Research Setup
                </span>
                {sidebarIsOverlay && (
                  <button
                    onClick={() => setSidebarForceState(false)}
                    className="p-1 rounded hover:bg-gray-100 transition-colors"
                  >
                    <PanelLeftClose className="w-4 h-4 text-gray-400" />
                  </button>
                )}
              </div>

              <InputPanel
                onStartResearch={startResearch}
                loading={loading}
                sourceConfig={sourceConfig}
              />

              <div className="border-t border-gray-100 pt-4">
                <FileUpload sessionId={sessionId} disabled={loading} />
              </div>

              <div className="border-t border-gray-100 pt-4">
                <SourceConfigPanel
                  sourceConfig={sourceConfig}
                  onSourceConfigChange={setSourceConfig}
                  disabled={loading}
                />
              </div>

              {hasSections && (
                <div className="border-t border-gray-100 pt-4">
                  <QuickPrompts
                    onRefine={refineSection}
                    disabled={loading || !hasSections}
                  />
                </div>
              )}
            </aside>
          </>
        )}

        {/* Report area */}
        <main className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-4">
            <ReportViewer
              sections={sections}
              metadata={metadata}
              loading={loading}
              agentProgress={agentProgress}
              refiningSections={refiningSections}
              status={status}
              onRegenerate={regenerateSection}
              onRefine={handleSectionRefine}
              onSaveEdit={saveSection}
              templateSections={templateSections}
              activityPanelOpen={activityPanelOpen}
            />
          </div>

          {/* Chat Panel — commented out for now */}
        </main>

        {/* Behind the Scenes panel */}
        <AgentActivityPanel
          activityLog={activityLog}
          open={activityPanelOpen}
          onClose={() => setActivityPanelOpen(false)}
          companyName={companyName}
          isMobile={isMobile}
        />
      </div>

      {showHelp && <HelpGuide onClose={() => setShowHelp(false)} />}
    </div>
  );
}
