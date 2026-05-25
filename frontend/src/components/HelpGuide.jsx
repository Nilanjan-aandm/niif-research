import { X, Rocket, LayoutGrid, MessageSquare, Pencil, Globe, Upload, Download, Keyboard } from 'lucide-react';

function Section({ icon: Icon, title, children }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1a365d] mb-2">
        <Icon className="w-4 h-4 text-[#2b6cb0]" />
        {title}
      </h3>
      <div className="text-[13px] text-gray-600 leading-relaxed pl-6 space-y-1.5">
        {children}
      </div>
    </div>
  );
}

function Kbd({ children }) {
  return (
    <kbd className="px-1.5 py-0.5 text-[11px] font-mono bg-gray-100 border border-gray-200 rounded text-gray-600">
      {children}
    </kbd>
  );
}

export default function HelpGuide({ onClose }) {
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 z-50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 shrink-0">
            <h2 className="text-sm font-semibold text-[#1a365d]">How to Use</h2>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-gray-100 transition-colors"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="overflow-y-auto px-5 py-4 space-y-5">
            <Section icon={Rocket} title="Getting Started">
              <p>Enter a company name and ticker (e.g. "Reliance Industries / RELIANCE") in the sidebar input.</p>
              <p>Optionally pick a time period and report template, then click <strong>Start Research</strong>.</p>
              <p>The AI agents will run in parallel and build your report section by section.</p>
            </Section>

            <Section icon={LayoutGrid} title="Understanding the Report">
              <p>The report is divided into four color-coded sections:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li><span className="font-medium text-blue-700">Company Overview</span> — business summary, segments, revenue drivers, recent developments</li>
                <li><span className="font-medium text-emerald-700">Financial Snapshot</span> — revenue trends, margins, leverage, ratios, consensus</li>
                <li><span className="font-medium text-amber-700">Key Insights &amp; Risks</span> — investment positives, risks, watchlist, outlook</li>
                <li><span className="font-medium text-purple-700">Peer Comparison</span> — relative valuation and competitive positioning</li>
              </ul>
              <p>Use the section tabs to jump between sections, or expand/collapse all at once.</p>
            </Section>

            <Section icon={MessageSquare} title="Refining Your Report">
              <p>Each section has a <strong>Feedback</strong> button — click it, describe the changes you want, and press <Kbd>Ctrl+Enter</Kbd> to submit.</p>
              <p>The <strong>Regenerate</strong> button re-runs the agent from scratch for that section.</p>
              <p>Use the <strong>Quick Refine</strong> prompts in the sidebar for common refinements like "Add more data" or "Make it concise."</p>
            </Section>

            <Section icon={Pencil} title="Editing Sections">
              <p>Click the pencil icon on any section to edit its markdown content directly.</p>
              <p>Save or cancel your changes. An <strong>"Edited"</strong> badge will appear on manually modified sections.</p>
              <p>If you regenerate an edited section, you'll be warned that your manual edits will be overwritten.</p>
            </Section>

            <Section icon={Globe} title="Source Management">
              <p>Each section has an expandable source list showing all citations used.</p>
              <p>In the sidebar, open <strong>Source Configuration</strong> to manage allowed and blocked domains.</p>
              <p>Add custom domains to the allow or block list, or reset to defaults. Sources from allowed domains are prioritized in research.</p>
            </Section>

            <Section icon={Upload} title="Uploading Documents">
              <p>Drag-and-drop or click the upload area in the sidebar. Supported formats: <strong>PDF, DOCX, XLSX</strong>.</p>
              <p>Uploaded document content is injected into the research context so agents can reference it when generating or refining sections.</p>
            </Section>

            <Section icon={Download} title="Exporting">
              <p>Click <strong>Export PDF</strong> in the header to open export options.</p>
              <p>Choose a citation style (numbered references or clickable hyperlinks) and source placement (appendix, per-section, or both).</p>
              <p>The report opens in a new tab with a print dialog — use <strong>Save as PDF</strong> from your browser.</p>
            </Section>

            <Section icon={Keyboard} title="Keyboard Shortcuts">
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                <Kbd>Ctrl+Enter</Kbd>
                <span>Submit section feedback</span>
                <Kbd>Enter</Kbd>
                <span>Add domain in source configuration</span>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}
