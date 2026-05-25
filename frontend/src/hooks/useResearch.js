import { useCallback, useState } from 'react';
import { startResearch as apiStartResearch, refineResearch as apiRefine, getReport, getTemplates, editSection } from '../services/api';
import useWebSocket from './useWebSocket';

export default function useResearch() {
  const [sessionId, setSessionId] = useState(null);
  const [sections, setSections] = useState({});
  const [metadata, setMetadata] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [agentProgress, setAgentProgress] = useState({});
  const [refiningSections, setRefiningSections] = useState(new Set());
  const [templateSections, setTemplateSections] = useState(null);
  const [activityLog, setActivityLog] = useState([]);
  const [activityPanelOpen, setActivityPanelOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');

  // Handle WebSocket messages directly via callback.
  // Each setter uses the functional form (prev => ...) so that React
  // correctly chains updates even when multiple onmessage events are
  // batched into a single render (React 18+ automatic batching).
  const handleMessage = useCallback((message) => {
    switch (message.type) {
      case 'status':
        setAgentProgress((prev) => ({
          ...prev,
          [message.node]: {
            status: message.status,
            message: message.message,
          },
        }));
        setStatus(message.message);
        break;

      case 'section_update':
        setSections((prev) => ({
          ...prev,
          [message.section_id]: {
            section_id: message.section_id,
            title: message.title,
            content: message.content,
            sources: message.sources,
            version: message.version,
            previous_content: message.previous_content,
            is_user_edited: message.is_user_edited || false,
          },
        }));
        setRefiningSections((prev) => {
          const next = new Set(prev);
          next.delete(message.section_id);
          return next;
        });
        break;

      case 'follow_up_response':
        setChatMessages((prev) => [
          ...prev,
          { role: 'assistant', content: message.message },
        ]);
        setLoading(false);
        break;

      case 'complete':
        setLoading(false);
        setRefiningSections(new Set());
        setStatus(`Complete in ${message.total_time_seconds}s — ${message.total_sources} sources`);
        if (message.ai_confidence_score !== undefined) {
          setMetadata((prev) => ({
            ...prev,
            ai_confidence_score: message.ai_confidence_score,
            confidence_breakdown: message.confidence_breakdown,
          }));
        }
        break;

      case 'agent_activity':
        setActivityLog((prev) => [...prev, message]);
        break;

      case 'error':
        setError(message.error);
        setLoading(false);
        setRefiningSections(new Set());
        break;

      default:
        break;
    }
  }, []);

  const { connected } = useWebSocket(sessionId, handleMessage);

  const startResearch = useCallback(async (companyNameArg, ticker, templateId, timePeriod, sourceConfig = null) => {
    setLoading(true);
    setError(null);
    setSections({});
    setMetadata(null);
    setChatMessages([]);
    setAgentProgress({});
    setStatus('Starting research...');
    setActivityLog([]);
    setActivityPanelOpen(true);
    setCompanyName(companyNameArg);

    // Fetch template sections for dynamic rendering
    try {
      const templates = await getTemplates();
      const active = templates.find((t) => t.id === templateId);
      if (active) setTemplateSections(active.sections);
    } catch {
      // fallback handled in ReportViewer
    }

    try {
      const result = await apiStartResearch(companyNameArg, ticker, templateId, timePeriod, sourceConfig);
      setSessionId(result.session_id);
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
      setLoading(false);
    }
  }, []);

  const sendFollowUp = useCallback(async (message) => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    setChatMessages((prev) => [...prev, { role: 'user', content: message }]);

    try {
      await apiRefine(sessionId, message, null, 'follow_up');
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
      setLoading(false);
    }
  }, [sessionId]);

  const regenerateSection = useCallback(async (sectionId) => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    setAgentProgress({});
    setRefiningSections(new Set([sectionId]));
    setActivityLog([]);
    setActivityPanelOpen(true);

    try {
      await apiRefine(sessionId, `Regenerate the ${sectionId.replace('_', ' ')} section`, sectionId, 'regenerate');
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
      setLoading(false);
      setRefiningSections(new Set());
    }
  }, [sessionId]);

  const refineSection = useCallback(async (message, targetSection = null) => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    if (targetSection) {
      setAgentProgress({});
      setRefiningSections(new Set([targetSection]));
      setActivityLog([]);
      setActivityPanelOpen(true);
    }

    try {
      await apiRefine(sessionId, message, targetSection, 'refine');
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
      setLoading(false);
      setRefiningSections(new Set());
    }
  }, [sessionId]);

  const fetchReport = useCallback(async () => {
    if (!sessionId) return;
    try {
      const data = await getReport(sessionId);
      setSections(data.sections);
    } catch {
      // Report may not be ready yet
    }
  }, [sessionId]);

  const saveSection = useCallback(async (sectionId, content) => {
    if (!sessionId) return;
    try {
      await editSection(sessionId, sectionId, content);
      // Optimistically update local state
      setSections((prev) => ({
        ...prev,
        [sectionId]: {
          ...prev[sectionId],
          content,
          is_user_edited: true,
        },
      }));
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
    }
  }, [sessionId]);

  return {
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
    fetchReport,
    saveSection,
  };
}
