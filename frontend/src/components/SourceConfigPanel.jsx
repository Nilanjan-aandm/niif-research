import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Filter, Plus, X, RotateCcw } from 'lucide-react';
import { getSourceDefaults } from '../services/api';

export default function SourceConfigPanel({ sourceConfig, onSourceConfigChange, disabled }) {
  const [showModal, setShowModal] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [newDomain, setNewDomain] = useState('');
  const [newBlockedDomain, setNewBlockedDomain] = useState('');
  const [defaults, setDefaults] = useState(null);

  // Load defaults on mount
  useEffect(() => {
    const loadDefaults = async () => {
      try {
        const data = await getSourceDefaults();
        setDefaults(data);
        // Initialize source config if not set
        if (!sourceConfig) {
          onSourceConfigChange(data);
        }
      } catch (err) {
        console.error('Failed to load source defaults:', err);
      }
    };
    loadDefaults();
  }, []);

  if (!sourceConfig) return null;

  const toggleCategory = (categoryId) => {
    const updated = {
      ...sourceConfig,
      categories: sourceConfig.categories.map((cat) =>
        cat.id === categoryId ? { ...cat, enabled: !cat.enabled } : cat
      ),
    };
    onSourceConfigChange(updated);
  };

  const addDomain = (categoryId) => {
    const domain = newDomain.trim().toLowerCase();
    if (!domain) return;

    const updated = {
      ...sourceConfig,
      categories: sourceConfig.categories.map((cat) =>
        cat.id === categoryId && !cat.domains.includes(domain)
          ? { ...cat, domains: [...cat.domains, domain] }
          : cat
      ),
    };
    onSourceConfigChange(updated);
    setNewDomain('');
  };

  const removeDomain = (categoryId, domain) => {
    const updated = {
      ...sourceConfig,
      categories: sourceConfig.categories.map((cat) =>
        cat.id === categoryId
          ? { ...cat, domains: cat.domains.filter((d) => d !== domain) }
          : cat
      ),
    };
    onSourceConfigChange(updated);
  };

  const addBlockedDomain = () => {
    const domain = newBlockedDomain.trim().toLowerCase();
    if (!domain || sourceConfig.blocklist.includes(domain)) return;

    onSourceConfigChange({
      ...sourceConfig,
      blocklist: [...sourceConfig.blocklist, domain],
    });
    setNewBlockedDomain('');
  };

  const removeBlockedDomain = (domain) => {
    onSourceConfigChange({
      ...sourceConfig,
      blocklist: sourceConfig.blocklist.filter((d) => d !== domain),
    });
  };

  const resetToDefaults = () => {
    if (defaults) {
      onSourceConfigChange(JSON.parse(JSON.stringify(defaults)));
      setExpandedCategory(null);
    }
  };

  const enabledCount = sourceConfig.categories.filter((c) => c.enabled).length;
  const totalDomains = sourceConfig.categories
    .filter((c) => c.enabled)
    .reduce((sum, c) => sum + c.domains.length, 0);

  return (
    <>
      {/* Sidebar trigger button */}
      <button
        onClick={() => setShowModal(true)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors text-left"
      >
        <Filter className="w-4 h-4 text-[#1a365d] shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-700">Source Configuration</div>
          <div className="text-[10px] text-gray-400">
            {enabledCount} categories, {totalDomains} domains
          </div>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
      </button>

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#1a365d]" />
                <h2 className="text-base font-semibold text-[#1a365d]">Source Configuration</h2>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Source Categories */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Source Categories
                </span>
                {sourceConfig.categories.map((cat) => (
                  <div key={cat.id} className="bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={cat.enabled}
                        onChange={() => toggleCategory(cat.id)}
                        disabled={disabled}
                        className="rounded border-gray-300 text-[#1a365d] focus:ring-blue-500"
                      />
                      <button
                        onClick={() =>
                          setExpandedCategory(expandedCategory === cat.id ? null : cat.id)
                        }
                        className="flex-1 flex items-center justify-between text-left"
                      >
                        <span className={`text-sm font-medium ${cat.enabled ? 'text-gray-700' : 'text-gray-400'}`}>
                          {cat.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-gray-400">
                            {cat.domains.length} {cat.domains.length === 1 ? 'domain' : 'domains'}
                          </span>
                          {expandedCategory === cat.id ? (
                            <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                          )}
                        </div>
                      </button>
                    </div>

                    {/* Expanded domain list */}
                    {expandedCategory === cat.id && (
                      <div className="px-3 pb-3 border-t border-gray-100 pt-2.5 space-y-2">
                        {cat.domains.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {cat.domains.map((domain) => (
                              <span
                                key={domain}
                                className="inline-flex items-center gap-1 bg-white border border-gray-200 rounded-md px-2 py-1 text-xs text-gray-600"
                              >
                                {domain}
                                <button
                                  onClick={() => removeDomain(cat.id, domain)}
                                  disabled={disabled}
                                  className="text-gray-400 hover:text-red-500"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400 italic">No domains configured</p>
                        )}

                        {/* Add domain input */}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newDomain}
                            onChange={(e) => setNewDomain(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDomain(cat.id))}
                            placeholder="Add domain..."
                            disabled={disabled}
                            className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-md text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          />
                          <button
                            onClick={() => addDomain(cat.id)}
                            disabled={disabled || !newDomain.trim()}
                            className="p-1.5 text-gray-400 hover:text-[#2b6cb0] hover:bg-blue-50 rounded-md disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Blocklist */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Blocked Domains
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sourceConfig.blocklist.map((domain) => (
                    <span
                      key={domain}
                      className="inline-flex items-center gap-1 bg-red-50 border border-red-100 rounded-md px-2 py-1 text-xs text-red-600"
                    >
                      {domain}
                      <button
                        onClick={() => removeBlockedDomain(domain)}
                        disabled={disabled}
                        className="text-red-300 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newBlockedDomain}
                    onChange={(e) => setNewBlockedDomain(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addBlockedDomain())}
                    placeholder="Block a domain..."
                    disabled={disabled}
                    className="flex-1 px-2.5 py-1.5 border border-gray-200 rounded-md text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                  <button
                    onClick={addBlockedDomain}
                    disabled={disabled || !newBlockedDomain.trim()}
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
              <button
                onClick={resetToDefaults}
                disabled={disabled}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to defaults
              </button>
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-1.5 bg-[#1a365d] text-white text-sm font-medium rounded-lg hover:bg-[#2d4a7c] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
