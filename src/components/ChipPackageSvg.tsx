import React from 'react';
import { MCU_TARGETS } from '../data/mcuTargets';
import { DrcProblem, McuId, McuPinDef, SchematicComponent } from '../types/psoc';

interface ChipPackageSvgProps {
  mcuId: McuId;
  components: SchematicComponent[];
  problems: DrcProblem[];
  selectedCompId: string | null;
  onClickPin: (pin: McuPinDef, assignedComp?: SchematicComponent) => void;
  compact?: boolean;
}

export const ChipPackageSvg: React.FC<ChipPackageSvgProps> = ({
  mcuId,
  components,
  problems,
  selectedCompId,
  onClickPin,
  compact = true,
}) => {
  const target = MCU_TARGETS[mcuId];
  const leftPins = target.pins.filter((p) => p.side === 'left');
  const bottomPins = target.pins.filter((p) => p.side === 'bottom');
  const rightPins = target.pins.filter((p) => p.side === 'right');
  const topPins = target.pins.filter((p) => p.side === 'top');

  const assignedMap = new Map<number, SchematicComponent>();
  for (const c of components) {
    if (c.gpio !== undefined) {
      assignedMap.set(c.gpio, c);
    }
  }

  const getPinStatusColor = (pin: McuPinDef, assigned?: SchematicComponent) => {
    if (pin.capabilities.power) return '#94A3B8';
    if (assigned) {
      const hasErr = problems.some(
        (pr) => pr.severity === 'error' && pr.gpio === pin.gpio
      );
      if (hasErr) return '#DC2626';
      const hasWarn = problems.some(
        (pr) => pr.severity === 'warning' && pr.gpio === pin.gpio
      );
      if (hasWarn) return '#D97706';
      return '#0284C7';
    }
    if (pin.capabilities.flashPsramConflict) return '#CBD5E1';
    return '#64748B';
  };

  // Layout geometry inside SVG viewBox 0 0 360 360
  const cx = 180;
  const cy = 180;
  const bodySize = 152;
  const bx = cx - bodySize / 2;
  const by = cy - bodySize / 2;

  const renderPinLead = (
    pin: McuPinDef,
    index: number,
    total: number
  ) => {
    const assigned = pin.gpio !== undefined ? assignedMap.get(pin.gpio) : undefined;
    const isSelected = assigned && selectedCompId === assigned.id;
    const fill = getPinStatusColor(pin, assigned);
    const padSpan = bodySize - 20;
    const step = total > 1 ? padSpan / (total - 1) : 0;

    const labelText = assigned
      ? `${pin.name} / ${assigned.signalAlias || assigned.instanceName}`
      : pin.name;

    if (pin.side === 'left') {
      const y = by + 10 + index * step;
      return (
        <g
          key={pin.packagePin}
          onClick={() => onClickPin(pin, assigned)}
          className="cursor-pointer group"
        >
          <rect
            x={bx - 8}
            y={y - 3}
            width={8}
            height={6}
            rx={1}
            fill={isSelected ? '#2563EB' : assigned ? fill : '#E2E8F0'}
            stroke="#475569"
            strokeWidth={0.7}
          />
          <text
            x={bx + 6}
            y={y + 2.5}
            className="font-mono text-[7px]"
            fill="#64748B"
          >
            {pin.packagePin}
          </text>
          <text
            x={bx - 12}
            y={y + 2.5}
            textAnchor="end"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              assigned ? 'font-semibold' : ''
            }`}
            fill={isSelected ? '#1D4ED8' : assigned ? fill : '#475569'}
          >
            {labelText}
          </text>
        </g>
      );
    }

    if (pin.side === 'right') {
      // Bottom to top order for standard QFN pin numbering
      const y = by + bodySize - 10 - index * step;
      return (
        <g
          key={pin.packagePin}
          onClick={() => onClickPin(pin, assigned)}
          className="cursor-pointer group"
        >
          <rect
            x={bx + bodySize}
            y={y - 3}
            width={8}
            height={6}
            rx={1}
            fill={isSelected ? '#2563EB' : assigned ? fill : '#E2E8F0'}
            stroke="#475569"
            strokeWidth={0.7}
          />
          <text
            x={bx + bodySize - 6}
            y={y + 2.5}
            textAnchor="end"
            className="font-mono text-[7px]"
            fill="#64748B"
          >
            {pin.packagePin}
          </text>
          <text
            x={bx + bodySize + 12}
            y={y + 2.5}
            textAnchor="start"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              assigned ? 'font-semibold' : ''
            }`}
            fill={isSelected ? '#1D4ED8' : assigned ? fill : '#475569'}
          >
            {labelText}
          </text>
        </g>
      );
    }

    if (pin.side === 'bottom') {
      const x = bx + 10 + index * step;
      return (
        <g
          key={pin.packagePin}
          onClick={() => onClickPin(pin, assigned)}
          className="cursor-pointer group"
        >
          <rect
            x={x - 3}
            y={by + bodySize}
            width={6}
            height={8}
            rx={1}
            fill={isSelected ? '#2563EB' : assigned ? fill : '#E2E8F0'}
            stroke="#475569"
            strokeWidth={0.7}
          />
          <text
            x={x}
            y={by + bodySize - 6}
            textAnchor="middle"
            className="font-mono text-[6.8px]"
            fill="#64748B"
          >
            {pin.packagePin}
          </text>
          <text
            x={x + 2.5}
            y={by + bodySize + 12}
            transform={`rotate(90, ${x + 2.5}, ${by + bodySize + 12})`}
            textAnchor="start"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              assigned ? 'font-semibold' : ''
            }`}
            fill={isSelected ? '#1D4ED8' : assigned ? fill : '#475569'}
          >
            {labelText}
          </text>
        </g>
      );
    }

    // Top side (right to left in standard QFN numbering)
    const x = bx + bodySize - 10 - index * step;
    return (
      <g
        key={pin.packagePin}
        onClick={() => onClickPin(pin, assigned)}
        className="cursor-pointer group"
      >
        <rect
          x={x - 3}
          y={by - 8}
          width={6}
          height={8}
          rx={1}
          fill={isSelected ? '#2563EB' : assigned ? fill : '#E2E8F0'}
          stroke="#475569"
          strokeWidth={0.7}
        />
        <text
          x={x}
          y={by + 11}
          textAnchor="middle"
          className="font-mono text-[6.8px]"
          fill="#64748B"
        >
          {pin.packagePin}
        </text>
        <text
          x={x + 2.5}
          y={by - 12}
          transform={`rotate(-90, ${x + 2.5}, ${by - 12})`}
          textAnchor="start"
          className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
            assigned ? 'font-semibold' : ''
          }`}
          fill={isSelected ? '#1D4ED8' : assigned ? fill : '#475569'}
        >
          {labelText}
        </text>
      </g>
    );
  };

  return (
    <svg viewBox="0 0 360 360" className="w-full h-auto select-none">
      {/* IC Package Body */}
      <rect
        x={bx}
        y={by}
        width={bodySize}
        height={bodySize}
        rx={6}
        fill="#F8FAFC"
        stroke="#334155"
        strokeWidth={1.6}
      />

      {/* Pin 1 Orientation Dot */}
      <circle
        cx={bx + 16}
        cy={by + 20}
        r={4.5}
        fill="#FFFFFF"
        stroke="#475569"
        strokeWidth={1.2}
      />

      {/* Chip Silkscreen Title */}
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        className="font-sans text-[12px] font-bold"
        fill="#0F172A"
      >
        {target.shortLabel}
      </text>
      <text
        x={cx}
        y={cy + 12}
        textAnchor="middle"
        className="font-mono text-[10px]"
        fill="#64748B"
      >
        {target.packageType}
      </text>

      {/* Pins around all 4 edges */}
      {leftPins.map((p, i) => renderPinLead(p, i, leftPins.length))}
      {bottomPins.map((p, i) => renderPinLead(p, i, bottomPins.length))}
      {rightPins.map((p, i) => renderPinLead(p, i, rightPins.length))}
      {topPins.map((p, i) => renderPinLead(p, i, topPins.length))}
    </svg>
  );
};
