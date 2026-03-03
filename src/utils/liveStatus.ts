import type { LiveStatus } from '../types';

export interface StatusOption {
  value: LiveStatus | '';
  label: string;
  icon: string;
  color: string;        // text color class
  bg: string;           // background class
  border: string;       // border class
  description: string;  // seller-facing hint
}

export const STATUS_OPTIONS: StatusOption[] = [
  {
    value: 'opening-soon',
    label: 'Opening Soon',
    icon: '⏳',
    color: 'text-zinc-700',
    bg: 'bg-zinc-100',
    border: 'border-zinc-300',
    description: 'Let buyers know you\'re not open yet',
  },
  {
    value: 'open',
    label: 'Open Now',
    icon: '🟢',
    color: 'text-green-700',
    bg: 'bg-green-50',
    border: 'border-green-300',
    description: 'Your pin pulses on the map — instant visibility',
  },
  {
    value: 'busy',
    label: 'It\'s Busy!',
    icon: '🔥',
    color: 'text-red-700',
    bg: 'bg-red-50',
    border: 'border-red-300',
    description: 'Social proof — shows buyers this sale is worth the trip',
  },
  {
    value: 'winding-down',
    label: 'Winding Down',
    icon: '🟡',
    color: 'text-yellow-700',
    bg: 'bg-yellow-50',
    border: 'border-yellow-300',
    description: 'Signals deal-hunters there\'s still time',
  },
  {
    value: 'closed',
    label: 'Closed',
    icon: '⚫',
    color: 'text-zinc-500',
    bg: 'bg-zinc-50',
    border: 'border-zinc-200',
    description: 'Stops people from driving to a finished sale',
  },
];

export const CLEAR_OPTION: StatusOption = {
  value: '',
  label: 'Clear Status',
  icon: '✕',
  color: 'text-zinc-400',
  bg: 'bg-white',
  border: 'border-zinc-200',
  description: 'Remove your live status',
};

export function getStatusOption(status?: LiveStatus | string): StatusOption | undefined {
  if (!status) return undefined;
  return STATUS_OPTIONS.find((o) => o.value === status);
}

export function getStatusBadge(status?: LiveStatus | string): { label: string; icon: string; className: string } | null {
  const opt = getStatusOption(status);
  if (!opt) return null;
  return {
    label: opt.label,
    icon: opt.icon,
    className: `${opt.bg} ${opt.color} ${opt.border} border`,
  };
}
