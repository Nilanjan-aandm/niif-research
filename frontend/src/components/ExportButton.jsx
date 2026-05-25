import { useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';

export default function ExportButton({ sessionId, disabled }) {
  const [exporting, setExporting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [citationStyle, setCitationStyle] = useState('numbered');
  const [sourcePlacement, setSourcePlacement] = useState('appendix');

  const handleExport = async () => {
    if (!sessionId || exporting) return;

    setShowModal(false);
    setExporting(true);
    try {
      const params = new URLSearchParams({
        citation_style: citationStyle,
        source_placement: sourcePlacement,
      });
      const url = `/api/v1/research/${sessionId}/export/html?${params}`;
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setTimeout(() => setExporting(false), 2000);
    }
  };

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        disabled={disabled || !sessionId || exporting}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {exporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        Export PDF
      </button>

      {/* Export Options Modal */}
      {showModal && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-50"
            onClick={() => setShowModal(false)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="bg-white rounded-xl shadow-2xl w-full max-w-sm"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-[#1a365d]">Export PDF</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1 rounded hover:bg-gray-100 transition-colors"
                >
                  <X className="w-4 h-4 text-gray-400" />
                </button>
              </div>

              {/* Options */}
              <div className="px-5 py-4 space-y-5">
                {/* Citation Style */}
                <fieldset>
                  <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Citation Style
                  </legend>
                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                      <input
                        type="radio"
                        name="citationStyle"
                        value="numbered"
                        checked={citationStyle === 'numbered'}
                        onChange={(e) => setCitationStyle(e.target.value)}
                        className="mt-0.5 accent-[#2b6cb0]"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700 group-hover:text-[#1a365d]">
                          Numbered references <span className="text-gray-400 font-normal">[1]</span>
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Inline citations become superscript numbers linked to a reference list
                        </div>
                      </div>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                      <input
                        type="radio"
                        name="citationStyle"
                        value="hyperlinks"
                        checked={citationStyle === 'hyperlinks'}
                        onChange={(e) => setCitationStyle(e.target.value)}
                        className="mt-0.5 accent-[#2b6cb0]"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700 group-hover:text-[#1a365d]">
                          Hyperlinks <span className="text-[#2b6cb0] font-normal underline">clickable</span>
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Keep links clickable in the PDF — best for digital sharing
                        </div>
                      </div>
                    </label>
                  </div>
                </fieldset>

                {/* Source Placement */}
                <fieldset>
                  <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Source Placement
                  </legend>
                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                      <input
                        type="radio"
                        name="sourcePlacement"
                        value="appendix"
                        checked={sourcePlacement === 'appendix'}
                        onChange={(e) => setSourcePlacement(e.target.value)}
                        className="mt-0.5 accent-[#2b6cb0]"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700 group-hover:text-[#1a365d]">
                          Consolidated appendix
                        </div>
                        <div className="text-[11px] text-gray-400">
                          All sources in a single References section at the end
                        </div>
                      </div>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                      <input
                        type="radio"
                        name="sourcePlacement"
                        value="per_section"
                        checked={sourcePlacement === 'per_section'}
                        onChange={(e) => setSourcePlacement(e.target.value)}
                        className="mt-0.5 accent-[#2b6cb0]"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700 group-hover:text-[#1a365d]">
                          After each section
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Sources listed below each report section
                        </div>
                      </div>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                      <input
                        type="radio"
                        name="sourcePlacement"
                        value="both"
                        checked={sourcePlacement === 'both'}
                        onChange={(e) => setSourcePlacement(e.target.value)}
                        className="mt-0.5 accent-[#2b6cb0]"
                      />
                      <div>
                        <div className="text-sm font-medium text-gray-700 group-hover:text-[#1a365d]">
                          Both
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Per-section sources and a consolidated appendix
                        </div>
                      </div>
                    </label>
                  </div>
                </fieldset>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 rounded-b-xl">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 text-sm text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExport}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-sm text-white bg-[#1a365d] rounded-lg hover:bg-[#2b6cb0] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PDF
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
