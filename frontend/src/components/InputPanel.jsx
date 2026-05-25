import { useEffect, useState } from 'react';
import { Search, Building2 } from 'lucide-react';
import { getTemplates } from '../services/api';
import { SECTION_META } from '../utils/sectionMeta';

export default function InputPanel({ onStartResearch, loading, sourceConfig }) {
  const [companyName, setCompanyName] = useState('');
  const [ticker, setTicker] = useState('');
  const [templateId, setTemplateId] = useState('default_research');
  const [templates, setTemplates] = useState([]);
  const [timePeriod, setTimePeriod] = useState(12);
  const [showSections, setShowSections] = useState(false);

  useEffect(() => {
    getTemplates().then(setTemplates).catch(() => {});
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!companyName.trim() || !ticker.trim()) return;
    onStartResearch(companyName.trim(), ticker.trim(), templateId, timePeriod, sourceConfig);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Company Name
        </label>
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="e.g. Reliance Industries"
            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            disabled={loading}
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Ticker Symbol
        </label>
        <input
          type="text"
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase())}
          placeholder="e.g. RELIANCE"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          disabled={loading}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Time Period (months)
        </label>
        <select
          value={timePeriod}
          onChange={(e) => setTimePeriod(Number(e.target.value))}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          disabled={loading}
        >
          <option value={6}>6 months</option>
          <option value={12}>12 months</option>
          <option value={24}>24 months</option>
        </select>
      </div>

      {templates.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Report Template
          </label>
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            disabled={loading}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowSections(!showSections)}
            className="text-[11px] text-blue-500 hover:text-blue-700 mt-1"
          >
            {showSections ? 'hide details' : 'details'}
          </button>
          {showSections && templates.find((t) => t.id === templateId) && (
            <div className="mt-1.5 space-y-1.5">
              <p className="text-xs text-gray-400">
                {templates.find((t) => t.id === templateId).description}
              </p>
              {templates.find((t) => t.id === templateId).sections.map((sectionId) => {
                const meta = SECTION_META[sectionId];
                if (!meta) return null;
                const Icon = meta.icon;
                return (
                  <div key={sectionId} className="flex items-center gap-2 py-0.5">
                    <div className={`w-5 h-5 rounded flex items-center justify-center ${meta.iconBgClass}`}>
                      <Icon className={`w-3 h-3 ${meta.iconTextClass}`} />
                    </div>
                    <span className="text-xs text-gray-600">{meta.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !companyName.trim() || !ticker.trim()}
        className="w-full flex items-center justify-center gap-2 bg-[#1a365d] text-white py-2.5 px-4 rounded-lg text-sm font-medium hover:bg-[#2b6cb0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        <Search className="w-4 h-4" />
        {loading ? 'Researching...' : 'Start Research'}
      </button>
    </form>
  );
}
