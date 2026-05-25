import { Zap } from 'lucide-react';

const PROMPTS = [
  { id: 'deeper_risks', label: 'Go deeper on risks', section: 'key_insights' },
  { id: 'recent_news', label: 'Add recent news', section: 'company_overview' },
  { id: 'concise', label: 'Make it concise', section: null },
  { id: 'peer_context', label: 'Add peer context', section: 'peer_comparison' },
  { id: 'more_financials', label: 'More financials', section: 'financial_snapshot' },
];

export default function QuickPrompts({ onRefine, disabled, inline = false }) {
  if (inline) {
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <Zap className="w-3 h-3 text-amber-500 shrink-0" />
        {PROMPTS.map((prompt) => (
          <button
            key={prompt.id}
            onClick={() => onRefine(prompt.label, prompt.section)}
            disabled={disabled}
            className="text-[11px] px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {prompt.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2">
        <Zap className="w-3.5 h-3.5 text-amber-500" />
        <span className="text-xs font-medium text-gray-600">Quick Refine</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PROMPTS.map((prompt) => (
          <button
            key={prompt.id}
            onClick={() => onRefine(prompt.label, prompt.section)}
            disabled={disabled}
            className="text-[11px] px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {prompt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
