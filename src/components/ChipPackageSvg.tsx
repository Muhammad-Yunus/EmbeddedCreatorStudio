import React from 'react';
import { MCU_TARGETS } from '../data/mcuTargets';
import { buildActiveGpioMap, ResolvedPinBinding } from '../engine/pinResolver';
import { DrcProblem, McuId, McuPinDef, SchematicComponent, SchematicWire } from '../types/psoc';

interface ChipPackageSvgProps {
  mcuId: McuId;
  components: SchematicComponent[];
  wires?: SchematicWire[];
  problems: DrcProblem[];
  selectedCompId: string | null;
  onClickPin: (
    pin: McuPinDef,
    assignedComp?: SchematicComponent,
    binding?: ResolvedPinBinding
  ) => void;
  compact?: boolean;
}

export const ChipPackageSvg: React.FC<ChipPackageSvgProps> = ({
  mcuId,
  components,
  wires = [],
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

  const activeGpioMap = buildActiveGpioMap(mcuId, components, wires);
  const compById = new Map<string, SchematicComponent>(
    components.map((c) => [c.id, c])
  );

  const selectedComp = selectedCompId ? compById.get(selectedCompId) : undefined;
  const canQuickAssign =
    selectedComp?.type === 'Pin' ||
    selectedComp?.type === 'DAC';

  const getPinStatusColor = (pin: McuPinDef, bindings?: ResolvedPinBinding[]) => {
    if (pin.capabilities.power) return '#94A3B8';
    if (bindings && bindings.length > 0) {
      if (bindings.length > 1) return '#DC2626';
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

  // Layout geometry centered at (180, 180) inside expanded non-clipping viewBox
  const cx = 180;
  const cy = 180;
  const bodySize = 152;
  const bx = cx - bodySize / 2;
  const by = cy - bodySize / 2;

  const renderPinLead = (pin: McuPinDef, index: number, total: number) => {
    const bindings = pin.gpio !== undefined ? activeGpioMap.get(pin.gpio) : undefined;
    const primaryBinding = bindings?.[0];
    const assigned = primaryBinding ? compById.get(primaryBinding.compId) : undefined;
    const isActive = Boolean(bindings && bindings.length > 0);
    const isSelected = Boolean(
      bindings && bindings.some((b) => b.compId === selectedCompId)
    );
    const fill = getPinStatusColor(pin, bindings);
    const padSpan = bodySize - 20;
    const step = total > 1 ? padSpan / (total - 1) : 0;

    const shortSignal = primaryBinding
      ? primaryBinding.signalName.length > 12
        ? primaryBinding.signalName.slice(0, 11) + '…'
        : primaryBinding.signalName
      : '';

    const labelText = isActive
      ? `${pin.name} / ${shortSignal}`
      : pin.name;

    const tipText = isActive && primaryBinding
      ? `P${pin.packagePin} · ${pin.name} → ${primaryBinding.instanceName}${
          primaryBinding.connectedPeripherals.length > 0
            ? ` (${primaryBinding.connectedPeripherals.join(', ')})`
            : ''
        }`
      : pin.gpio !== undefined
      ? `P${pin.packagePin} · ${pin.name}${
          canQuickAssign && !pin.capabilities.flashPsramConflict
            ? ` (Click to assign to ${selectedComp?.instanceName})`
            : ''
        }`
      : `P${pin.packagePin} · ${pin.name} (Power/System)`;

    const padColor = isSelected ? '#1D4ED8' : isActive ? fill : '#E2E8F0';
    const textColor = isSelected ? '#1D4ED8' : isActive ? fill : '#64748B';

    if (pin.side === 'left') {
      const y = by + 10 + index * step;
      return (
        <g
          key={pin.packagePin}
          onClick={() => onClickPin(pin, assigned, primaryBinding)}
          className="cursor-pointer group"
        >
          <title>{tipText}</title>
          {isActive && (
            <rect
              x={bx - 10}
              y={y - 4.5}
              width={11}
              height={9}
              rx={2}
              fill={fill}
              opacity={0.22}
            />
          )}
          <rect
            x={bx - 8}
            y={y - 3}
            width={8}
            height={6}
            rx={1}
            fill={padColor}
            stroke={isSelected ? '#1E3A8A' : isActive ? fill : '#475569'}
            strokeWidth={isSelected ? 1.1 : 0.7}
          />
          {isActive && (
            <circle cx={bx - 10.5} cy={y} r={1.8} fill={fill} />
          )}
          <text
            x={bx + 6}
            y={y + 2.5}
            className="font-mono text-[7px]"
            fill={isActive ? '#0F172A' : '#64748B'}
          >
            {pin.packagePin}
          </text>
          <text
            x={bx - 14}
            y={y + 2.5}
            textAnchor="end"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              isActive ? 'font-bold' : ''
            }`}
            fill={textColor}
          >
            {labelText}
          </text>
        </g>
      );
    }

    if (pin.side === 'right') {
      const y = by + bodySize - 10 - index * step;
      return (
        <g
          key={pin.packagePin}
          onClick={() => onClickPin(pin, assigned, primaryBinding)}
          className="cursor-pointer group"
        >
          <title>{tipText}</title>
          {isActive && (
            <rect
              x={bx + bodySize - 1}
              y={y - 4.5}
              width={11}
              height={9}
              rx={2}
              fill={fill}
              opacity={0.22}
            />
          )}
          <rect
            x={bx + bodySize}
            y={y - 3}
            width={8}
            height={6}
            rx={1}
            fill={padColor}
            stroke={isSelected ? '#1E3A8A' : isActive ? fill : '#475569'}
            strokeWidth={isSelected ? 1.1 : 0.7}
          />
          {isActive && (
            <circle cx={bx + bodySize + 10.5} cy={y} r={1.8} fill={fill} />
          )}
          <text
            x={bx + bodySize - 6}
            y={y + 2.5}
            textAnchor="end"
            className="font-mono text-[7px]"
            fill={isActive ? '#0F172A' : '#64748B'}
          >
            {pin.packagePin}
          </text>
          <text
            x={bx + bodySize + 14}
            y={y + 2.5}
            textAnchor="start"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              isActive ? 'font-bold' : ''
            }`}
            fill={textColor}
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
          onClick={() => onClickPin(pin, assigned, primaryBinding)}
          className="cursor-pointer group"
        >
          <title>{tipText}</title>
          {isActive && (
            <rect
              x={x - 4.5}
              y={by + bodySize - 1}
              width={9}
              height={11}
              rx={2}
              fill={fill}
              opacity={0.22}
            />
          )}
          <rect
            x={x - 3}
            y={by + bodySize}
            width={6}
            height={8}
            rx={1}
            fill={padColor}
            stroke={isSelected ? '#1E3A8A' : isActive ? fill : '#475569'}
            strokeWidth={isSelected ? 1.1 : 0.7}
          />
          {isActive && (
            <circle cx={x} cy={by + bodySize + 10.5} r={1.8} fill={fill} />
          )}
          <text
            x={x}
            y={by + bodySize - 6}
            textAnchor="middle"
            className="font-mono text-[6.8px]"
            fill={isActive ? '#0F172A' : '#64748B'}
          >
            {pin.packagePin}
          </text>
          <text
            x={x - 2.5}
            y={by + bodySize + 14}
            transform={`rotate(90, ${x - 2.5}, ${by + bodySize + 14})`}
            textAnchor="start"
            className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
              isActive ? 'font-bold' : ''
            }`}
            fill={textColor}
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
        onClick={() => onClickPin(pin, assigned, primaryBinding)}
        className="cursor-pointer group"
      >
        <title>{tipText}</title>
        {isActive && (
          <rect
            x={x - 4.5}
            y={by - 10}
            width={9}
            height={11}
            rx={2}
            fill={fill}
            opacity={0.22}
          />
        )}
        <rect
          x={x - 3}
          y={by - 8}
          width={6}
          height={8}
          rx={1}
          fill={padColor}
          stroke={isSelected ? '#1E3A8A' : isActive ? fill : '#475569'}
          strokeWidth={isSelected ? 1.1 : 0.7}
        />
        {isActive && (
          <circle cx={x} cy={by - 10.5} r={1.8} fill={fill} />
        )}
        <text
          x={x}
          y={by + 11}
          textAnchor="middle"
          className="font-mono text-[6.8px]"
          fill={isActive ? '#0F172A' : '#64748B'}
        >
          {pin.packagePin}
        </text>
        <text
          x={x + 2.5}
          y={by - 14}
          transform={`rotate(-90, ${x + 2.5}, ${by - 14})`}
          textAnchor="start"
          className={`font-mono ${compact ? 'text-[7.5px]' : 'text-[8.5px]'} ${
            isActive ? 'font-bold' : ''
          }`}
          fill={textColor}
        >
          {labelText}
        </text>
      </g>
    );
  };

  return (
    <svg
      viewBox={compact ? '-42 -42 444 444' : '-50 -50 460 460'}
      className="w-full h-auto select-none"
    >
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
        y={cy - 8}
        textAnchor="middle"
        className="font-sans text-[12px] font-bold"
        fill="#0F172A"
      >
        {target.shortLabel}
      </text>
      <text
        x={cx}
        y={cy + 7}
        textAnchor="middle"
        className="font-mono text-[10px]"
        fill="#64748B"
      >
        {target.packageType}
      </text>
      <text
        x={cx}
        y={cy + 22}
        textAnchor="middle"
        className="font-mono text-[8.5px] font-semibold"
        fill="#0284C7"
      >
        {activeGpioMap.size} Active GPIO{activeGpioMap.size === 1 ? '' : 's'}
      </text>

      {/* Pins around all 4 edges */}
      {leftPins.map((p, i) => renderPinLead(p, i, leftPins.length))}
      {bottomPins.map((p, i) => renderPinLead(p, i, bottomPins.length))}
      {rightPins.map((p, i) => renderPinLead(p, i, rightPins.length))}
      {topPins.map((p, i) => renderPinLead(p, i, topPins.length))}
    </svg>
  );
};
