import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';

export default function SourceCitations({ sources }) {
  const [expanded, setExpanded] = useState(false);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-700"
      >
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {sources.length} source{sources.length !== 1 ? 's' : ''}
      </button>

      {expanded && (
        <ul className="mt-2 space-y-1.5">
          {sources.map((source, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
              <span className="text-gray-400 mt-0.5 shrink-0">[{i + 1}]</span>
              <div className="min-w-0">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span className="truncate">{source.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                {source.date && (
                  <span className="text-gray-400 text-[10px]">{source.date}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
