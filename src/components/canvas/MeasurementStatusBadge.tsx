import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { CADDocument } from '../../cad/core/CADTypes';
import type { ProjectState } from '../../types/infrastructure';
import {
  deriveProjectMeasurementContext,
  getTrustBadgeLabel
} from '../../engineering/MeasurementEngine';

export interface MeasurementStatusBadgeProps {
  project: Pick<ProjectState, 'settings'>;
  cadDocument?: Pick<CADDocument, 'header' | 'underlay'> | null;
  compact?: boolean;
  onClick?: () => void;
  className?: string;
}

export const MeasurementStatusBadge: React.FC<MeasurementStatusBadgeProps> = ({
  project,
  cadDocument,
  compact = false,
  onClick,
  className = ''
}) => {
  const ctx = deriveProjectMeasurementContext(project, cadDocument);
  const badgeLabel = getTrustBadgeLabel(ctx.confidence, ctx.trustSource);
  const scaleText = ctx.scalePxPerMeter !== null ? `${ctx.scalePxPerMeter} px/m` : '—';

  const toneClass =
    ctx.confidence === 'verified'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
      : ctx.confidence === 'unavailable'
      ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
      : 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/35';

  const Icon =
    ctx.confidence === 'verified'
      ? CheckCircle2
      : ctx.confidence === 'unavailable'
      ? XCircle
      : AlertTriangle;

  const content = (
    <>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate font-semibold">
        {compact ? badgeLabel : ctx.statusLabelVi}
      </span>
      <span className="font-mono tabular-nums opacity-85 shrink-0">({scaleText})</span>
    </>
  );

  const sharedClasses = `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] leading-tight max-w-full ${toneClass} ${className}`;
  const titleText = ctx.warningMessageVi
    ? `${ctx.statusLabelVi} — ${ctx.warningMessageVi}`
    : ctx.statusLabelVi;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={titleText}
        className={`${sharedClasses} hover:brightness-95 transition-all cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <span title={titleText} className={sharedClasses}>
      {content}
    </span>
  );
};
