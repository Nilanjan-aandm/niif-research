import { ArrowRight } from 'lucide-react';

/**
 * Visual divider showing a handoff between agent stages.
 */
export default function HandoffDivider({ message }) {
  return (
    <div className="flex items-center gap-2 py-2.5 my-1 handoff-animate">
      <div className="flex-1 h-px bg-gray-200" />
      <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 rounded-full border border-gray-100">
        <ArrowRight className="w-3 h-3 text-gray-400" />
        <span className="text-[10px] text-gray-500 font-medium whitespace-nowrap">
          {message}
        </span>
      </div>
      <div className="flex-1 h-px bg-gray-200" />
    </div>
  );
}
