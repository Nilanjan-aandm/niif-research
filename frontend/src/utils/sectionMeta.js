import { Building2, TrendingUp, Lightbulb, Users, Brain, ShieldCheck } from 'lucide-react';

export const SECTION_META = {
  company_overview: {
    icon: Building2,
    label: 'Company Overview',
    borderClass: 'border-l-blue-500',
    iconBgClass: 'bg-blue-50',
    iconTextClass: 'text-blue-600',
    badgeBgClass: 'bg-blue-50',
    badgeTextClass: 'text-blue-700',
    dotClass: 'bg-blue-500',
  },
  financial_snapshot: {
    icon: TrendingUp,
    label: 'Financial Snapshot',
    borderClass: 'border-l-green-500',
    iconBgClass: 'bg-green-50',
    iconTextClass: 'text-green-600',
    badgeBgClass: 'bg-green-50',
    badgeTextClass: 'text-green-700',
    dotClass: 'bg-green-500',
  },
  key_insights: {
    icon: Lightbulb,
    label: 'Key Insights & Risks',
    borderClass: 'border-l-amber-500',
    iconBgClass: 'bg-amber-50',
    iconTextClass: 'text-amber-600',
    badgeBgClass: 'bg-amber-50',
    badgeTextClass: 'text-amber-700',
    dotClass: 'bg-amber-500',
  },
  peer_comparison: {
    icon: Users,
    label: 'Peer Comparison',
    borderClass: 'border-l-purple-500',
    iconBgClass: 'bg-purple-50',
    iconTextClass: 'text-purple-600',
    badgeBgClass: 'bg-purple-50',
    badgeTextClass: 'text-purple-700',
    dotClass: 'bg-purple-500',
  },
};

export const SECTION_ORDER = ['company_overview', 'financial_snapshot', 'key_insights', 'peer_comparison'];

export const AGENT_IDENTITY = {
  orchestrator: {
    name: 'Orchestrator',
    shortName: 'Orchestrator',
    icon: Brain,
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-600',
    nameClass: 'text-slate-700',
  },
  company_overview: {
    name: 'Company Overview Agent',
    shortName: 'Company',
    icon: Building2,
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-600',
    nameClass: 'text-blue-700',
  },
  financial_snapshot: {
    name: 'Financial Snapshot Agent',
    shortName: 'Financial',
    icon: TrendingUp,
    bgClass: 'bg-green-50',
    textClass: 'text-green-600',
    nameClass: 'text-green-700',
  },
  key_insights: {
    name: 'Key Insights Agent',
    shortName: 'Insights',
    icon: Lightbulb,
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-600',
    nameClass: 'text-amber-700',
  },
  peer_comparison: {
    name: 'Peer Comparison Agent',
    shortName: 'Peers',
    icon: Users,
    bgClass: 'bg-purple-50',
    textClass: 'text-purple-600',
    nameClass: 'text-purple-700',
  },
  qa: {
    name: 'Quality Assurance Agent',
    shortName: 'QA',
    icon: ShieldCheck,
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-600',
    nameClass: 'text-rose-700',
  },
};

export const DEFAULT_SECTION_ORDER = SECTION_ORDER;
