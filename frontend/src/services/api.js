import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
});

export async function getSourceDefaults() {
  const { data } = await api.get('/sources/defaults');
  return data;
}

export async function startResearch(companyName, ticker, templateId = 'default_research', timePeriodMonths = 12, sourceConfig = null) {
  const payload = {
    company_name: companyName,
    ticker,
    template_id: templateId,
    time_period_months: timePeriodMonths,
  };
  if (sourceConfig) {
    payload.source_config = sourceConfig;
  }
  const { data } = await api.post('/research', payload);
  return data;
}

export async function refineResearch(sessionId, message, targetSection = null, action = 'follow_up') {
  const { data } = await api.post(`/research/${sessionId}/refine`, {
    message,
    target_section: targetSection,
    action,
  });
  return data;
}

export async function uploadDocument(sessionId, file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post(`/research/${sessionId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function getReport(sessionId) {
  const { data } = await api.get(`/research/${sessionId}/report`);
  return data;
}

export async function exportPdf(sessionId, options = {}) {
  const params = {};
  if (options.citationStyle) params.citation_style = options.citationStyle;
  if (options.sourcePlacement) params.source_placement = options.sourcePlacement;
  const response = await api.get(`/research/${sessionId}/export/pdf`, {
    responseType: 'blob',
    params,
  });
  return response.data;
}

export async function editSection(sessionId, sectionId, content) {
  const { data } = await api.patch(`/research/${sessionId}/sections/${sectionId}`, { content });
  return data;
}

export async function getTemplates() {
  const { data } = await api.get('/templates');
  return data;
}

export async function healthCheck() {
  const { data } = await api.get('/health');
  return data;
}
