import React from 'react';
import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { getDomainWireColor } from '../engine/router';
import { PortDef, SchematicComponent, SimSignalState } from '../types/psoc';

interface SchematicBlockProps {
  component: SchematicComponent;
  selected: boolean;
  highlighted: boolean;
  wireSourcePort: { compId: string; portId: string } | null;
  simActive: boolean;
  portStates: Record<string, SimSignalState>;
  onMouseDownBlock: (e: React.MouseEvent, compId: string) => void;
  onClickPort: (e: React.MouseEvent, compId: string, port: PortDef) => void;
  onDoubleClickBlock: (compId: string) => void;
}

export const SchematicBlock: React.FC<SchematicBlockProps> = ({
  component,
  selected,
  highlighted,
  wireSourcePort,
  simActive,
  portStates,
  onMouseDownBlock,
  onClickPort,
  onDoubleClickBlock,
}) => {
  const def = COMPONENT_CATALOG[component.type];
  if (!def) return null;

  const { width, height, shape } = def;

  const renderPortHandle = (port: PortDef) => {
    const isSource =
      wireSourcePort?.compId === component.id && wireSourcePort?.portId === port.id;
    const portColor = getDomainWireColor(port.domain);
    const simState = portStates[`${component.id}:${port.id}`];

    return (
      <g
        key={port.id}
        transform={`translate(${port.dx}, ${port.dy})`}
        onClick={(e) => {
          e.stopPropagation();
          onClickPort(e, component.id, port);
        }}
        className="cursor-crosshair group"
      >
        {/* Invisible larger hit target */}
        <circle r={9} fill="transparent" />

        {/* Short stub lead extending slightly outward on standard blocks */}
        {shape === 'block' && port.side === 'left' && (
          <line x1={-6} y1={0} x2={0} y2={0} stroke="#475569" strokeWidth={1.2} />
        )}
        {shape === 'block' && port.side === 'right' && (
          <line x1={0} y1={0} x2={6} y2={0} stroke="#475569" strokeWidth={1.2} />
        )}

        {/* Small square terminal port */}
        <rect
          x={-3.5}
          y={-3.5}
          width={7}
          height={7}
          rx={1}
          fill={isSource ? '#2563EB' : '#FFFFFF'}
          stroke={isSource ? '#1D4ED8' : portColor}
          strokeWidth={1.5}
          className="transition-transform group-hover:scale-125"
        />

        {/* Live simulation signal pill next to active output port */}
        {simActive && simState && port.direction === 'out' && (
          <g transform={`translate(${port.side === 'right' ? 10 : -46}, -7)`}>
            <rect
              width={36}
              height={14}
              rx={3}
              fill={simState.value > 0.5 ? '#DCFCE7' : '#F1F5F9'}
              stroke={simState.value > 0.5 ? '#16A34A' : '#94A3B8'}
              strokeWidth={0.8}
            />
            <text
              x={18}
              y={10}
              textAnchor="middle"
              className="font-mono text-[8.5px] font-semibold"
              fill={simState.value > 0.5 ? '#15803D' : '#475569'}
            >
              {simState.label}
            </text>
          </g>
        )}
      </g>
    );
  };

  // Pin Tag Rendering (Physical GPIO Pad)
  if (shape === 'pin') {
    const isLeftWire = component.x > 500;
    const gpioText =
      component.gpio !== undefined
        ? `[GPIO${component.gpio}${component.signalAlias ? ` / ${component.signalAlias}` : ''}]`
        : '[Unassigned]';
    const domainColor =
      component.params.signalType === 'analog'
        ? '#B45309'
        : component.params.signalType === 'comms'
        ? '#0369A1'
        : '#0F766E';

    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-2}
          y={-2}
          width={width + 4}
          height={height + 4}
          rx={4}
          fill={selected ? 'rgba(37, 99, 235, 0.08)' : highlighted ? 'rgba(234, 179, 8, 0.12)' : 'transparent'}
          stroke={selected ? '#2563EB' : highlighted ? '#D97706' : 'transparent'}
          strokeWidth={1.5}
          strokeDasharray={selected ? undefined : '4 2'}
        />

        {/* PSoC Physical Pin Square-X symbol */}
        <g transform={`translate(${isLeftWire ? 4 : width - 16}, 10)`}>
          <rect
            x={0}
            y={0}
            width={12}
            height={12}
            fill="#FFFFFF"
            stroke="#475569"
            strokeWidth={1.3}
          />
          <line x1={0} y1={0} x2={12} y2={12} stroke="#475569" strokeWidth={1.1} />
          <line x1={12} y1={0} x2={0} y2={12} stroke="#475569" strokeWidth={1.1} />
        </g>

        <text
          x={isLeftWire ? 22 : width - 22}
          y={14}
          textAnchor={isLeftWire ? 'start' : 'end'}
          className="font-sans text-[11.5px] font-bold"
          fill="#0F172A"
        >
          {component.instanceName}
        </text>
        <text
          x={isLeftWire ? 22 : width - 22}
          y={27}
          textAnchor={isLeftWire ? 'start' : 'end'}
          className="font-mono text-[10px] font-medium"
          fill={domainColor}
        >
          {gpioText}
        </text>

        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // ISR Terminal Flag
  if (shape === 'isr') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-2}
          y={-2}
          width={width + 4}
          height={height + 4}
          rx={4}
          fill={selected ? 'rgba(220, 38, 38, 0.08)' : 'transparent'}
          stroke={selected ? '#DC2626' : 'transparent'}
          strokeWidth={1.5}
        />
        <line x1={0} y1={16} x2={14} y2={16} stroke="#DC2626" strokeWidth={1.5} />
        <rect
          x={14}
          y={10}
          width={12}
          height={12}
          rx={1.5}
          fill="#DC2626"
          stroke="#991B1B"
          strokeWidth={1.2}
        />
        <text x={32} y={20} className="font-sans text-[12px] font-bold" fill="#1E293B">
          {component.instanceName}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Vref Yellow Tag
  if (shape === 'vref') {
    const vText = String(component.params.voltage ?? '1.024V');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <text x={0} y={20} className="font-sans text-[11.5px] font-semibold" fill="#1E293B">
          Vref
        </text>
        <rect
          x={28}
          y={6}
          width={48}
          height={20}
          rx={2}
          fill="#FEF08A"
          stroke={selected ? '#2563EB' : '#475569'}
          strokeWidth={selected ? 1.8 : 1.1}
        />
        <text x={52} y={19} textAnchor="middle" className="font-mono text-[10px] font-semibold" fill="#1E293B">
          {vText}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Vss Ground Symbol
  if (shape === 'vss') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <line x1={16} y1={0} x2={16} y2={10} stroke="#1D4ED8" strokeWidth={1.5} />
        <polygon
          points="6,10 26,10 16,22"
          fill="#FFFFFF"
          stroke={selected ? '#2563EB' : '#1D4ED8'}
          strokeWidth={1.5}
        />
        <text x={16} y={32} textAnchor="middle" className="font-sans text-[10px] font-semibold" fill="#1E3A8A">
          {component.instanceName}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Resistor Symbol
  if (shape === 'resistor') {
    const ohms = String(component.params.ohms ?? '10K');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-4}
          y={0}
          width={40}
          height={64}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <path
          d="M 16 0 L 16 14 L 8 18 L 24 24 L 8 30 L 24 36 L 8 42 L 24 48 L 16 52 L 16 64"
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={1.6}
        />
        <text
          x={-2}
          y={36}
          textAnchor="end"
          className="font-mono text-[10.5px] font-semibold"
          fill="#1E3A8A"
        >
          {component.instanceName}
        </text>
        <text
          x={32}
          y={36}
          textAnchor="start"
          className="font-mono text-[10.5px]"
          fill="#1E3A8A"
        >
          {ohms}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Vcc Supply Rail Symbol
  if (shape === 'vcc') {
    const rail = String(component.params.rail ?? '3.3V');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-2}
          y={-2}
          width={width + 4}
          height={height + 4}
          rx={3}
          fill={selected ? 'rgba(220, 38, 38, 0.08)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <line x1={24} y1={14} x2={24} y2={32} stroke="#DC2626" strokeWidth={1.6} />
        <line x1={10} y1={14} x2={38} y2={14} stroke="#DC2626" strokeWidth={2.4} strokeLinecap="round" />
        <text x={24} y={9} textAnchor="middle" className="font-mono text-[9.5px] font-bold" fill="#991B1B">
          {component.instanceName} ({rail})
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Capacitor Symbol (Vertical Parallel Plates)
  if (shape === 'capacitor') {
    const farads = String(component.params.farads ?? '100nF');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-4}
          y={0}
          width={40}
          height={64}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <line x1={16} y1={0} x2={16} y2={27} stroke="#1D4ED8" strokeWidth={1.6} />
        <line x1={4} y1={27} x2={28} y2={27} stroke="#1D4ED8" strokeWidth={2.2} />
        <line x1={4} y1={37} x2={28} y2={37} stroke="#1D4ED8" strokeWidth={2.2} />
        <line x1={16} y1={37} x2={16} y2={64} stroke="#1D4ED8" strokeWidth={1.6} />
        <text x={-2} y={36} textAnchor="end" className="font-mono text-[10.5px] font-semibold" fill="#1E3A8A">
          {component.instanceName}
        </text>
        <text x={32} y={36} textAnchor="start" className="font-mono text-[10.5px]" fill="#1E3A8A">
          {farads}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Inductor Coil Symbol
  if (shape === 'inductor') {
    const henries = String(component.params.henries ?? '10uH');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={0}
          y={-2}
          width={width}
          height={height + 4}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <path
          d="M 0 16 L 12 16 A 5 7 0 0 1 22 16 A 5 7 0 0 1 32 16 A 5 7 0 0 1 42 16 A 5 7 0 0 1 52 16 L 64 16"
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={1.6}
        />
        <text x={32} y={5} textAnchor="middle" className="font-mono text-[9.5px] font-semibold" fill="#1E3A8A">
          {component.instanceName} · {henries}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Diode / LED Symbol
  if (shape === 'diode') {
    const kind = String(component.params.kind ?? 'LED (Red)');
    const isLed = kind.includes('LED');
    const isGreen = kind.includes('Green');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={0}
          y={-2}
          width={width}
          height={height + 4}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <line x1={0} y1={16} x2={22} y2={16} stroke="#334155" strokeWidth={1.5} />
        <polygon
          points="22,7 39,16 22,25"
          fill={isLed ? (isGreen ? '#86EFAC' : '#FCA5A5') : '#E2E8F0'}
          stroke={isLed ? (isGreen ? '#15803D' : '#B91C1C') : '#334155'}
          strokeWidth={1.4}
        />
        <line
          x1={40}
          y1={7}
          x2={40}
          y2={25}
          stroke={isLed ? (isGreen ? '#15803D' : '#B91C1C') : '#334155'}
          strokeWidth={2}
        />
        <line x1={40} y1={16} x2={64} y2={16} stroke="#334155" strokeWidth={1.5} />
        {isLed && (
          <g stroke={isGreen ? '#16A34A' : '#DC2626'} strokeWidth={1.1}>
            <line x1={32} y1={4} x2={38} y2={-1} />
            <line x1={38} y1={6} x2={44} y2={1} />
          </g>
        )}
        <text x={32} y={33} textAnchor="middle" className="font-mono text-[9px] font-semibold" fill="#334155">
          {component.instanceName}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Potentiometer (3-Terminal Divider + Wiper Arrow)
  if (shape === 'potentiometer') {
    const ohms = String(component.params.ohms ?? '10K');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={-4}
          y={0}
          width={54}
          height={64}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <path
          d="M 16 0 L 16 14 L 8 18 L 24 24 L 8 30 L 24 36 L 8 42 L 24 48 L 16 52 L 16 64"
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={1.6}
        />
        {/* Wiper arrow touching body and leading out to port */}
        <line x1={48} y1={32} x2={26} y2={32} stroke="#D97706" strokeWidth={1.6} />
        <polygon points="24,32 30,28.5 30,35.5" fill="#D97706" />
        <text x={-2} y={35} textAnchor="end" className="font-mono text-[10px] font-semibold" fill="#1E3A8A">
          {component.instanceName} ({ohms})
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Off-chip Quartz Crystal Symbol
  if (shape === 'crystal') {
    const freq = String(component.params.freqLabel ?? '32.768 kHz');
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={0}
          y={-2}
          width={width}
          height={height + 4}
          rx={3}
          fill={selected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
          stroke={selected ? '#2563EB' : 'transparent'}
          strokeWidth={1.2}
        />
        <line x1={0} y1={16} x2={20} y2={16} stroke="#0369A1" strokeWidth={1.5} />
        <line x1={20} y1={6} x2={20} y2={26} stroke="#0369A1" strokeWidth={1.8} />
        <rect x={25} y={6} width={14} height={20} fill="#E0F2FE" stroke="#0369A1" strokeWidth={1.4} />
        <line x1={44} y1={6} x2={44} y2={26} stroke="#0369A1" strokeWidth={1.8} />
        <line x1={44} y1={16} x2={64} y2={16} stroke="#0369A1" strokeWidth={1.5} />
        <text x={32} y={35} textAnchor="middle" className="font-mono text-[9px] font-semibold" fill="#0C4A6E">
          {component.instanceName} · {freq}
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Logic Gates (AND, NAND, OR, NOR, XOR, XNOR, NOT, BUF, SCHMITT)
  if (shape.startsWith('gate_')) {
    const isInvBubble =
      shape === 'gate_nand' || shape === 'gate_nor' || shape === 'gate_xnor';
    const isSingleInput =
      shape === 'gate_not' || shape === 'gate_buf' || shape === 'gate_schmitt';
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        {(shape === 'gate_and' || shape === 'gate_nand') && (
          <path
            d="M 10 6 L 32 6 A 18 18 0 0 1 32 42 L 10 42 Z"
            fill="#F8FAFC"
            stroke={selected ? '#2563EB' : '#334155'}
            strokeWidth={selected ? 2 : 1.4}
          />
        )}
        {(shape === 'gate_or' || shape === 'gate_nor') && (
          <path
            d="M 8 6 Q 20 24 8 42 Q 34 42 50 24 Q 34 6 8 6 Z"
            fill="#F8FAFC"
            stroke={selected ? '#2563EB' : '#334155'}
            strokeWidth={selected ? 2 : 1.4}
          />
        )}
        {(shape === 'gate_xor' || shape === 'gate_xnor') && (
          <>
            <path
              d="M 6 6 Q 16 24 6 42"
              fill="none"
              stroke={selected ? '#2563EB' : '#334155'}
              strokeWidth={1.4}
            />
            <path
              d="M 13 6 Q 23 24 13 42 Q 36 42 50 24 Q 36 6 13 6 Z"
              fill="#F8FAFC"
              stroke={selected ? '#2563EB' : '#334155'}
              strokeWidth={selected ? 2 : 1.4}
            />
          </>
        )}
        {isInvBubble && (
          <circle
            cx={53.5}
            cy={24}
            r={3.5}
            fill="#F8FAFC"
            stroke={selected ? '#2563EB' : '#334155'}
            strokeWidth={1.4}
          />
        )}
        {(shape === 'gate_not' || shape === 'gate_buf') && (
          <>
            <line x1={0} y1={16} x2={6} y2={16} stroke="#334155" strokeWidth={1.3} />
            <polygon
              points="6,4 36,16 6,28"
              fill="#F8FAFC"
              stroke={selected ? '#2563EB' : '#334155'}
              strokeWidth={selected ? 2 : 1.4}
            />
            {shape === 'gate_not' ? (
              <>
                <circle cx={40} cy={16} r={3.5} fill="#F8FAFC" stroke="#334155" strokeWidth={1.4} />
                <line x1={43.5} y1={16} x2={48} y2={16} stroke="#334155" strokeWidth={1.3} />
              </>
            ) : (
              <line x1={36} y1={16} x2={48} y2={16} stroke="#334155" strokeWidth={1.3} />
            )}
          </>
        )}
        {shape === 'gate_schmitt' && (
          <>
            <line x1={0} y1={24} x2={12} y2={24} stroke="#334155" strokeWidth={1.3} />
            <polygon
              points="12,6 50,24 12,42"
              fill="#F8FAFC"
              stroke={selected ? '#2563EB' : '#334155'}
              strokeWidth={selected ? 2 : 1.4}
            />
            {/* IEEE Hysteresis loop glyph inside Schmitt triangle */}
            <path
              d="M 18 29 L 25 29 L 25 19 L 31 19 M 22 29 L 22 19 L 28 19"
              fill="none"
              stroke="#0284C7"
              strokeWidth={1.4}
            />
            <line x1={50} y1={24} x2={64} y2={24} stroke="#334155" strokeWidth={1.3} />
          </>
        )}
        {/* Lead stubs to 2-input gate edges */}
        {!isSingleInput && (
          <>
            <line x1={0} y1={16} x2={12} y2={16} stroke="#334155" strokeWidth={1.3} />
            <line x1={0} y1={32} x2={12} y2={32} stroke="#334155" strokeWidth={1.3} />
            <line x1={isInvBubble ? 57 : 50} y1={24} x2={64} y2={24} stroke="#334155" strokeWidth={1.3} />
          </>
        )}
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // SR Latch
  if (shape === 'sr_latch') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          rx={2}
          fill="#F8FAFC"
          stroke={selected ? '#2563EB' : '#475569'}
          strokeWidth={selected ? 2 : 1.2}
        />
        <text x={40} y={18} textAnchor="middle" className="font-sans text-[11px] font-semibold" fill="#1E293B">
          {component.instanceName}
        </text>
        <text x={10} y={35} className="font-mono text-[10.5px] font-bold" fill="#334155">
          S
        </text>
        <text x={10} y={67} className="font-mono text-[10.5px] font-bold" fill="#334155">
          R
        </text>
        <text x={width - 10} y={35} textAnchor="end" className="font-mono text-[10.5px] font-bold" fill="#334155">
          Q
        </text>
        <line x1={width - 18} y1={55} x2={width - 10} y2={55} stroke="#334155" strokeWidth={1.1} />
        <text x={width - 10} y={67} textAnchor="end" className="font-mono text-[10.5px] font-bold" fill="#334155">
          Q
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Demultiplexer (1 -> 2 Reversed Trapezoid)
  if (shape === 'demux') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <text x={24} y={-8} textAnchor="middle" className="font-sans text-[11px] font-semibold" fill="#1E293B">
          {component.instanceName}
        </text>
        <polygon
          points={`0,16 ${width},0 ${width},${height} 0,${height - 16}`}
          fill="#F8FAFC"
          stroke={selected ? '#2563EB' : '#475569'}
          strokeWidth={selected ? 2 : 1.2}
        />
        <text x={8} y={35.5} className="font-mono text-[10px] font-semibold" fill="#334155">
          in
        </text>
        <text x={8} y={66} className="font-mono text-[9.5px] font-semibold" fill="#334155">
          sel
        </text>
        {def.ports
          .filter((p) => p.side === 'right')
          .map((p) => (
            <text
              key={p.id}
              x={width - 8}
              y={p.dy + 3.5}
              textAnchor="end"
              className="font-mono text-[10px] font-semibold"
              fill="#334155"
            >
              {p.label}
            </text>
          ))}
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // D Flip-Flop
  if (shape === 'dff') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          rx={2}
          fill="#F8FAFC"
          stroke={selected ? '#2563EB' : '#475569'}
          strokeWidth={selected ? 2 : 1.2}
        />
        <text x={40} y={18} textAnchor="middle" className="font-sans text-[11px] font-semibold" fill="#1E293B">
          {component.instanceName}
        </text>
        <text x={10} y={35} className="font-mono text-[10.5px]" fill="#334155">
          d
        </text>
        <text x={width - 10} y={35} textAnchor="end" className="font-mono text-[10.5px]" fill="#334155">
          q
        </text>
        <polygon points="0,58 7,64 0,70" fill="none" stroke="#475569" strokeWidth={1.2} />
        <text x={11} y={67} className="font-mono text-[10px]" fill="#334155">
          clock
        </text>
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Trapezoid Mux / AMux
  if (shape === 'mux') {
    return (
      <g
        transform={`translate(${component.x}, ${component.y})`}
        onMouseDown={(e) => onMouseDownBlock(e, component.id)}
        onDoubleClick={() => onDoubleClickBlock(component.id)}
        className="cursor-move select-none"
      >
        <text x={24} y={-8} textAnchor="middle" className="font-sans text-[11px] font-semibold" fill="#1E293B">
          {component.instanceName}
        </text>
        <polygon
          points={`0,0 ${width},16 ${width},${height - 16} 0,${height}`}
          fill={component.type === 'AMux' ? '#FEF9C3' : '#F8FAFC'}
          stroke={selected ? '#2563EB' : '#475569'}
          strokeWidth={selected ? 2 : 1.2}
        />
        {def.ports
          .filter((p) => p.side === 'left')
          .map((p) => (
            <text
              key={p.id}
              x={8}
              y={p.dy + 3.5}
              className="font-mono text-[10px] font-semibold"
              fill="#334155"
            >
              {p.label}
            </text>
          ))}
        {def.ports.map(renderPortHandle)}
      </g>
    );
  }

  // Standard PSoC Creator Rectangular Block (Analog, Digital, Clock, DSP, Comms, Thermistor)
  const headerH = 22;
  const freqLabel = String(component.params.freqLabel ?? '10 kHz');

  return (
    <g
      transform={`translate(${component.x}, ${component.y})`}
      onMouseDown={(e) => onMouseDownBlock(e, component.id)}
      onDoubleClick={() => onDoubleClickBlock(component.id)}
      className="cursor-move select-none"
    >
      {/* Selection / Highlight Glow */}
      {(selected || highlighted) && (
        <rect
          x={-4}
          y={-4}
          width={width + 8}
          height={height + 8}
          rx={4}
          fill="none"
          stroke={selected ? '#2563EB' : '#D97706'}
          strokeWidth={2}
          strokeDasharray={selected ? undefined : '4 2'}
        />
      )}

      {/* Main Rectangular Body */}
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        rx={2}
        fill="#F1F5F9"
        stroke="#475569"
        strokeWidth={1.2}
      />

      {/* Colored Top Header Banner */}
      <rect
        x={0}
        y={0}
        width={width}
        height={headerH}
        rx={1}
        fill={def.headerColor}
        stroke="#475569"
        strokeWidth={1.2}
      />
      <text
        x={width / 2}
        y={15}
        textAnchor="middle"
        className="font-sans text-[11.5px] font-bold"
        fill={def.headerTextColor}
      >
        {def.title}
      </text>

      {/* Instance Name Subtitle */}
      <text
        x={width / 2}
        y={35}
        textAnchor="middle"
        className="font-sans text-[10.5px] font-medium"
        fill="#1E293B"
      >
        {component.instanceName}
      </text>

      {/* Internal Schematic Glyphs per Component Type */}
      {component.type === 'Clock' && (
        <g transform="translate(18, 42)">
          <rect x={0} y={0} width={76} height={24} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <path
            d="M 8 18 L 16 18 L 16 6 L 28 6 L 28 18 L 40 18 L 40 6 L 52 6 L 52 18 L 64 18 L 64 6 L 68 6"
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.5}
          />
          <text x={38} y={34} textAnchor="middle" className="font-mono text-[9.5px]" fill="#475569">
            {freqLabel}
          </text>
        </g>
      )}

      {(component.type === 'ADC_DelSig' || component.type === 'ADC_SAR') && (
        <g transform="translate(42, 46)">
          <polygon
            points="0,0 54,24 0,48"
            fill="#BAE6FD"
            stroke="#0369A1"
            strokeWidth={1.3}
          />
          <text x={18} y={28} textAnchor="middle" className="font-sans text-[13px] font-bold" fill="#0C4A6E">
            ±ΔΣ
          </text>
          <text
            x={30}
            y={60}
            textAnchor="middle"
            className="font-mono text-[9.5px]"
            fill="#475569"
          >
            {String(component.params.resolution ?? '12-bit')}
          </text>
        </g>
      )}

      {(component.type === 'Opamp' || component.type === 'PGA' || component.type === 'Comparator') && (
        <g transform="translate(26, 40)">
          <polygon
            points="0,0 56,24 0,48"
            fill={component.type === 'Opamp' ? '#22D3EE' : '#FDE047'}
            fillOpacity={0.65}
            stroke="#334155"
            strokeWidth={1.2}
          />
          <text x={6} y={16} className="font-mono text-[11px] font-bold" fill="#0F172A">
            +
          </text>
          <text x={6} y={40} className="font-mono text-[12px] font-bold" fill="#0F172A">
            -
          </text>
        </g>
      )}

      {component.type === 'FIR_Filter' && (
        <g transform="translate(36, 46)">
          <text x={28} y={-2} textAnchor="middle" className="font-mono text-[8.5px]" fill="#64748B">
            ESP-DSP FIR / Biquad
          </text>
          <rect x={4} y={6} width={48} height={32} fill="#FFFFFF" stroke="#64748B" strokeWidth={1} />
          <path
            d="M 10 14 L 26 14 Q 34 14 40 32 L 48 32"
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.8}
          />
        </g>
      )}

      {component.type === 'FFT_Accel' && (
        <g transform="translate(32, 42)">
          <text x={40} y={4} textAnchor="middle" className="font-mono text-[8.5px]" fill="#64748B">
            ESP-DSP {String(component.params.points ?? '1024')}-pt FFT
          </text>
        </g>
      )}

      {component.type === 'PID_Ctrl' && (
        <g transform="translate(32, 42)">
          <text x={40} y={4} textAnchor="middle" className="font-mono text-[8.5px]" fill="#64748B">
            ESP-DSP PID
          </text>
        </g>
      )}

      {component.type === 'Char_LCD' && (
        <g transform="translate(14, 48)">
          <rect x={0} y={0} width={76} height={34} rx={2} fill="#334155" stroke="#1E293B" strokeWidth={1} />
          <rect x={6} y={5} width={64} height={24} fill="#A3E635" stroke="#4D7C0F" strokeWidth={1} />
          <text x={38} y={20} textAnchor="middle" className="font-mono text-[8px] font-bold" fill="#1A2E05">
            16x2 LCD
          </text>
        </g>
      )}

      {component.type === 'Thermistor' && (
        <g transform="translate(46, 42)">
          <line x1={18} y1={4} x2={18} y2={62} stroke="#334155" strokeWidth={1.2} />
          <rect x={13} y={10} width={10} height={16} fill="#FFFFFF" stroke="#334155" strokeWidth={1} />
          <rect x={13} y={36} width={10} height={16} fill="#FFFFFF" stroke="#334155" strokeWidth={1} />
          <line x1={7} y1={50} x2={29} y2={38} stroke="#334155" strokeWidth={1.2} />
          <text x={-2} y={22} textAnchor="end" className="font-mono text-[8.5px]" fill="#334155">
            Rref
          </text>
          <text x={-2} y={48} textAnchor="end" className="font-mono text-[8.5px]" fill="#334155">
            RT
          </text>
          <circle cx={48} cy={52} r={5} fill="#EF4444" stroke="#991B1B" strokeWidth={1} />
          <rect x={46} y={36} width={4} height={14} rx={2} fill="#EF4444" />
        </g>
      )}

      {component.type === 'PWM' && (
        <g>
          {/* Standard PWM Duty-Cycle Waveform Glyph in open left/lower area */}
          <g transform="translate(10, 82)">
            <rect x={0} y={0} width={60} height={36} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
            <path
              d="M 4 26 L 8 26 L 8 10 L 22 10 L 22 26 L 32 26 L 32 10 L 46 10 L 46 26 L 56 26"
              fill="none"
              stroke="#16A34A"
              strokeWidth={1.6}
            />
            <line x1={8} y1={31} x2={22} y2={31} stroke="#64748B" strokeWidth={0.9} />
            <text x={30} y={34} textAnchor="middle" className="font-mono text-[7.5px]" fill="#475569">
              {Number(component.params.dutyPercent ?? 50)}% duty
            </text>
          </g>
          <text
            x={width / 2}
            y={height - 6}
            textAnchor="middle"
            className="font-mono text-[8.5px]"
            fill="#64748B"
          >
            8-bit / {String(component.params.resolutionBits ?? '10-bit')}
          </text>
        </g>
      )}

      {component.type === 'MCPWM' && (
        <g transform="translate(44, 48)">
          <rect x={0} y={0} width={54} height={44} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Complementary PWM H/L waveforms with deadtime gap */}
          <path d="M 4 16 L 10 16 L 10 6 L 26 6 L 26 16 L 50 16" fill="none" stroke="#16A34A" strokeWidth={1.5} />
          <path d="M 4 26 L 10 26 L 10 36 L 26 36 L 26 26 L 50 26" fill="none" stroke="#0284C7" strokeWidth={1.5} />
          <line x1={29} y1={4} x2={29} y2={38} stroke="#DC2626" strokeWidth={0.8} strokeDasharray="2 1" />
          <text x={27} y={42} textAnchor="middle" className="font-mono text-[7px]" fill="#64748B">
            H/L DT:{String(component.params.deadtimeNs ?? 250)}ns
          </text>
        </g>
      )}

      {component.type === 'Counter' && (
        <g transform="translate(46, 46)">
          <rect x={0} y={0} width={48} height={38} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Stair-step Binary Counter Ramp */}
          <path
            d="M 6 30 L 14 30 L 14 23 L 22 23 L 22 16 L 30 16 L 30 9 L 38 9 L 38 30"
            fill="none"
            stroke="#15803D"
            strokeWidth={1.6}
          />
          <text x={24} y={36} textAnchor="middle" className="font-mono text-[7.5px]" fill="#475569">
            0→{String(component.params.period ?? 1000)}
          </text>
        </g>
      )}

      {component.type === 'QuadDec' && (
        <g transform="translate(46, 48)">
          <rect x={0} y={0} width={52} height={42} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* 90-degree quadrature A & B phases */}
          <path d="M 4 16 L 12 16 L 12 6 L 28 6 L 28 16 L 44 16 L 44 6" fill="none" stroke="#16A34A" strokeWidth={1.4} />
          <path d="M 4 30 L 20 30 L 20 20 L 36 20 L 36 30 L 48 30" fill="none" stroke="#0284C7" strokeWidth={1.4} />
          <text x={26} y={40} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            A/B 90° 4x
          </text>
        </g>
      )}

      {component.type === 'GDMA' && (
        <g transform="translate(40, 44)">
          <rect x={0} y={0} width={48} height={26} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <rect x={4} y={5} width={12} height={16} rx={1} fill="#DCFCE7" stroke="#16A34A" strokeWidth={1} />
          <rect x={32} y={5} width={12} height={16} rx={1} fill="#DBEAFE" stroke="#2563EB" strokeWidth={1} />
          <line x1={18} y1={10} x2={30} y2={10} stroke="#334155" strokeWidth={1.2} />
          <polygon points="30,10 26,7.5 26,12.5" fill="#334155" />
          <line x1={30} y1={16} x2={18} y2={16} stroke="#334155" strokeWidth={1.2} />
          <polygon points="18,16 22,13.5 22,18.5" fill="#334155" />
        </g>
      )}

      {component.type === 'Control_Reg' && (
        <g transform="translate(10, 44)">
          <rect x={0} y={0} width={52} height={42} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <rect x={6} y={6} width={10} height={8} fill="#DCFCE7" stroke="#16A34A" strokeWidth={0.9} />
          <rect x={20} y={6} width={10} height={8} fill="#DCFCE7" stroke="#16A34A" strokeWidth={0.9} />
          <rect x={34} y={6} width={10} height={8} fill="#F1F5F9" stroke="#64748B" strokeWidth={0.9} />
          <text x={26} y={26} textAnchor="middle" className="font-mono text-[8px] font-bold" fill="#334155">
            [D0..D7]
          </text>
          <path d="M 8 34 L 44 34 M 40 31 L 44 34 L 40 37" fill="none" stroke="#16A34A" strokeWidth={1.2} />
        </g>
      )}

      {component.type === 'Status_Reg' && (
        <g transform="translate(62, 46)">
          <rect x={0} y={0} width={56} height={46} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <path d="M 8 12 L 44 12 M 12 9 L 8 12 L 12 15" fill="none" stroke="#0284C7" strokeWidth={1.2} />
          <text x={28} y={27} textAnchor="middle" className="font-mono text-[8px] font-bold" fill="#334155">
            [S0..S7]
          </text>
          <rect x={8} y={32} width={10} height={8} fill="#BAE6FD" stroke="#0284C7" strokeWidth={0.9} />
          <rect x={23} y={32} width={10} height={8} fill="#BAE6FD" stroke="#0284C7" strokeWidth={0.9} />
          <rect x={38} y={32} width={10} height={8} fill="#F1F5F9" stroke="#64748B" strokeWidth={0.9} />
        </g>
      )}

      {component.type === 'LUT' && (
        <g transform="translate(32, 44)">
          <rect x={0} y={0} width={48} height={38} rx={2} fill="#FFFFFF" stroke="#64748B" strokeWidth={0.9} />
          <line x1={16} y1={0} x2={16} y2={38} stroke="#CBD5E1" strokeWidth={0.8} />
          <line x1={32} y1={0} x2={32} y2={38} stroke="#CBD5E1" strokeWidth={0.8} />
          <line x1={0} y1={13} x2={48} y2={13} stroke="#CBD5E1" strokeWidth={0.8} />
          <line x1={0} y1={25} x2={48} y2={25} stroke="#CBD5E1" strokeWidth={0.8} />
          <text x={8} y={10} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">0</text>
          <text x={24} y={10} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">1</text>
          <text x={40} y={10} textAnchor="middle" className="font-mono text-[7px] font-bold" fill="#16A34A">1</text>
          <text x={8} y={22} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">1</text>
          <text x={24} y={22} textAnchor="middle" className="font-mono text-[7px] font-bold" fill="#16A34A">1</text>
          <text x={40} y={22} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">0</text>
          <text x={24} y={35} textAnchor="middle" className="font-mono text-[7.5px] font-semibold" fill="#0F172A">
            {String(component.params.truthTable ?? '0xCA')}
          </text>
        </g>
      )}

      {component.type === 'CapSense' && (
        <g>
          <text
            x={width / 2}
            y={46}
            textAnchor="middle"
            className="font-mono text-[8.5px]"
            fill="#64748B"
          >
            14-bit CSD
          </text>
          {/* Interdigitated Capacitive Touch Pad + Touch Field Arcs */}
          <g transform="translate(46, 54)">
            <rect x={0} y={0} width={52} height={40} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
            <line x1={12} y1={24} x2={22} y2={24} stroke="#D97706" strokeWidth={1.4} />
            <line x1={22} y1={14} x2={22} y2={34} stroke="#D97706" strokeWidth={2.2} />
            <line x1={30} y1={14} x2={30} y2={34} stroke="#D97706" strokeWidth={2.2} />
            <line x1={30} y1={24} x2={40} y2={24} stroke="#D97706" strokeWidth={1.4} />
            <path d="M 19 9 Q 26 3 33 9" fill="none" stroke="#0284C7" strokeWidth={1.2} />
            <path d="M 15 13 Q 26 6 37 13" fill="none" stroke="#0284C7" strokeWidth={1} />
          </g>
        </g>
      )}

      {component.type === 'RMT_TX' && (
        <g>
          <text
            x={width / 2}
            y={46}
            textAnchor="middle"
            className="font-mono text-[8.5px]"
            fill="#64748B"
          >
            ESP RMT 80 MHz
          </text>
          {/* Asymmetric WS2812 / IR Pulse Train Symbol */}
          <g transform="translate(44, 54)">
            <rect x={0} y={0} width={56} height={38} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
            <path
              d="M 4 24 L 8 24 L 8 10 L 14 10 L 14 24 L 24 24 L 24 10 L 38 10 L 38 24 L 44 24 L 44 10 L 50 10 L 50 24 L 54 24"
              fill="none"
              stroke="#059669"
              strokeWidth={1.5}
            />
            <text x={28} y={34} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
              T0H / T1H
            </text>
          </g>
        </g>
      )}

      {component.type === 'PID_Ctrl' && (
        <g transform="translate(56, 48)">
          <rect x={0} y={0} width={48} height={38} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Control Theory Summing Node Σ + Feedback Arrow */}
          <circle cx={15} cy={17} r={8} fill="#DCFCE7" stroke="#15803D" strokeWidth={1.3} />
          <text x={15} y={20.5} textAnchor="middle" className="font-sans text-[11px] font-bold" fill="#14532D">
            Σ
          </text>
          <path d="M 23 17 L 42 17 M 38 14 L 42 17 L 38 20" fill="none" stroke="#15803D" strokeWidth={1.2} />
          <path d="M 35 17 L 35 30 L 15 30 L 15 25" fill="none" stroke="#64748B" strokeWidth={1} strokeDasharray="2 1" />
          <text x={24} y={36} textAnchor="middle" className="font-mono text-[6.8px]" fill="#475569">
            Kp · Ki · Kd
          </text>
        </g>
      )}

      {component.type === 'FFT_Accel' && (
        <g transform="translate(36, 42)">
          <text x={36} y={4} textAnchor="middle" className="font-mono text-[8.5px]" fill="#64748B">
            ESP-DSP {String(component.params.points ?? '1024')}-pt FFT
          </text>
          <rect x={6} y={10} width={60} height={46} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Frequency Spectrum Analyzer Bars */}
          <line x1={12} y1={46} x2={60} y2={46} stroke="#64748B" strokeWidth={1} />
          <rect x={15} y={36} width={5} height={10} fill="#8B5CF6" />
          <rect x={23} y={26} width={5} height={20} fill="#7C3AED" />
          <rect x={31} y={16} width={5} height={30} fill="#6D28D9" />
          <rect x={39} y={29} width={5} height={17} fill="#7C3AED" />
          <rect x={47} y={39} width={5} height={7} fill="#8B5CF6" />
          <text x={36} y={53} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            |X(f)| Spectrum
          </text>
        </g>
      )}

      {component.type === 'UART' && (
        <g transform="translate(10, 44)">
          <rect x={0} y={0} width={60} height={52} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <path
            d="M 4 14 L 10 14 L 10 28 L 22 28 L 22 14 L 34 14 L 34 28 L 46 28 L 46 14 L 56 14"
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.5}
          />
          <text x={30} y={40} textAnchor="middle" className="font-mono text-[7.5px] font-semibold" fill="#334155">
            8N1 Frame
          </text>
          <text x={30} y={49} textAnchor="middle" className="font-mono text-[7px]" fill="#64748B">
            {String(component.params.baudRate ?? '115200')} bps
          </text>
        </g>
      )}

      {component.type === 'SPI_Master' && (
        <g transform="translate(10, 44)">
          <rect x={0} y={0} width={82} height={54} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <text x={6} y={12} className="font-mono text-[7px]" fill="#64748B">SCK</text>
          <path d="M 24 14 L 28 14 L 28 6 L 34 6 L 34 14 L 40 14 L 40 6 L 46 6 L 46 14 L 52 14 L 52 6 L 58 6 L 58 14 L 74 14" fill="none" stroke="#0284C7" strokeWidth={1.3} />
          <text x={6} y={29} className="font-mono text-[7px]" fill="#64748B">SDA</text>
          <rect x={24} y={20} width={50} height={12} fill="#E0F2FE" stroke="#0284C7" strokeWidth={0.9} />
          <text x={49} y={28.5} textAnchor="middle" className="font-mono text-[7.5px] font-bold" fill="#0369A1">
            SHIFT REG
          </text>
          <text x={41} y={46} textAnchor="middle" className="font-mono text-[7.5px]" fill="#475569">
            {String(component.params.clockMhz ?? 20)} MHz · {String(component.params.mode ?? 'Mode 0')}
          </text>
        </g>
      )}

      {component.type === 'I2C_Master' && (
        <g transform="translate(10, 42)">
          <rect x={0} y={0} width={66} height={44} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Two-wire open-drain pull-up resistors symbol */}
          <line x1={12} y1={6} x2={54} y2={6} stroke="#DC2626" strokeWidth={1.2} />
          <rect x={20} y={10} width={6} height={10} fill="#FEE2E2" stroke="#475569" strokeWidth={0.9} />
          <rect x={40} y={10} width={6} height={10} fill="#FEE2E2" stroke="#475569" strokeWidth={0.9} />
          <line x1={23} y1={6} x2={23} y2={10} stroke="#475569" strokeWidth={1} />
          <line x1={43} y1={6} x2={43} y2={10} stroke="#475569" strokeWidth={1} />
          <line x1={10} y1={24} x2={56} y2={24} stroke="#0284C7" strokeWidth={1.3} />
          <line x1={10} y1={31} x2={56} y2={31} stroke="#0284C7" strokeWidth={1.3} />
          <line x1={23} y1={20} x2={23} y2={24} stroke="#475569" strokeWidth={1} />
          <line x1={43} y1={20} x2={43} y2={31} stroke="#475569" strokeWidth={1} />
          <text x={33} y={41} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            {String(component.params.freqKhz ?? '400 kHz')}
          </text>
        </g>
      )}

      {component.type === 'I2S_RX' && (
        <g transform="translate(44, 44)">
          <rect x={0} y={0} width={52} height={40} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Audio PCM Sine/Waveform + Mic Icon */}
          <path
            d="M 6 20 Q 12 6 18 20 T 30 20 T 42 20"
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.5}
          />
          <text x={26} y={35} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            PCM RX
          </text>
        </g>
      )}

      {component.type === 'I2S_TX' && (
        <g transform="translate(46, 44)">
          <rect x={0} y={0} width={52} height={40} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Speaker Cone Symbol */}
          <polygon points="10,15 17,15 26,8 26,30 17,23 10,23" fill="#BAE6FD" stroke="#0369A1" strokeWidth={1.1} />
          <path d="M 31 13 Q 36 19 31 25" fill="none" stroke="#0284C7" strokeWidth={1.3} />
          <path d="M 35 10 Q 42 19 35 28" fill="none" stroke="#0284C7" strokeWidth={1.1} />
          <text x={26} y={37} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            DAC I2S
          </text>
        </g>
      )}

      {component.type === 'ULP_Wakeup' && (
        <g transform="translate(82, 70)">
          <rect x={0} y={0} width={68} height={22} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.8} />
          <path d="M 13 5 A 6 6 0 1 0 19 15 A 4.8 4.8 0 1 1 13 5 Z" fill="#0284C7" />
          <path d="M 28 15 L 34 15 L 34 7 L 40 7 L 40 15 L 48 15" fill="none" stroke="#16A34A" strokeWidth={1.2} />
          <text x={58} y={14} textAnchor="middle" className="font-mono text-[7px]" fill="#475569">
            RTC
          </text>
        </g>
      )}

      {component.type === 'DAC' && (
        <g transform="translate(42, 42)">
          <polygon
            points="54,0 0,22 54,44"
            fill="#BAE6FD"
            stroke="#0369A1"
            strokeWidth={1.3}
          />
          <text x={35} y={26} textAnchor="middle" className="font-sans text-[12px] font-bold" fill="#0C4A6E">
            D/A
          </text>
          <text x={27} y={50} textAnchor="middle" className="font-mono text-[8px]" fill="#475569">
            8-bit VDAC
          </text>
        </g>
      )}

      {component.type === 'Sample_Hold' && (
        <g transform="translate(46, 44)">
          <rect x={0} y={0} width={52} height={42} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Standard Sample & Hold Switch + Hold Capacitor Schematic */}
          <line x1={4} y1={16} x2={14} y2={16} stroke="#334155" strokeWidth={1.3} />
          <line x1={14} y1={16} x2={26} y2={9} stroke="#D97706" strokeWidth={1.5} />
          <line x1={26} y1={16} x2={48} y2={16} stroke="#334155" strokeWidth={1.3} />
          <line x1={33} y1={16} x2={33} y2={24} stroke="#1D4ED8" strokeWidth={1.2} />
          <line x1={27} y1={24} x2={39} y2={24} stroke="#1D4ED8" strokeWidth={1.8} />
          <line x1={27} y1={29} x2={39} y2={29} stroke="#1D4ED8" strokeWidth={1.8} />
          <line x1={33} y1={29} x2={33} y2={35} stroke="#1D4ED8" strokeWidth={1.2} />
          <line x1={28} y1={35} x2={38} y2={35} stroke="#1D4ED8" strokeWidth={1.4} />
        </g>
      )}

      {component.type === 'Watchdog' && (
        <g transform="translate(42, 44)">
          <rect x={0} y={0} width={54} height={42} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          <circle cx={27} cy={16} r={10} fill="#FEF3C7" stroke="#D97706" strokeWidth={1.3} />
          <line x1={27} y1={16} x2={27} y2={10} stroke="#92400E" strokeWidth={1.4} />
          <line x1={27} y1={16} x2={33} y2={19} stroke="#DC2626" strokeWidth={1.4} />
          <text x={27} y={37} textAnchor="middle" className="font-mono text-[7.5px] font-semibold" fill="#475569">
            {String(component.params.timeoutMs ?? 5000)} ms
          </text>
        </g>
      )}

      {component.type === 'Pulse_Gen' && (
        <g transform="translate(42, 44)">
          <rect x={0} y={0} width={56} height={42} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Trigger pulse -> calibrated one-shot tau pulse */}
          <path d="M 6 24 L 14 24 L 14 10 L 38 10 L 38 24 L 50 24" fill="none" stroke="#16A34A" strokeWidth={1.6} />
          <text x={28} y={36} textAnchor="middle" className="font-mono text-[7.5px]" fill="#475569">
            τ={String(component.params.pulseUs ?? 5000)}µs
          </text>
        </g>
      )}

      {component.type === 'CAN_TWAI' && (
        <g transform="translate(10, 44)">
          <rect x={0} y={0} width={72} height={54} rx={2} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} />
          {/* Differential CAN_H / CAN_L Transceiver Triangle + Differential Wave */}
          <polygon points="8,10 30,22 8,34" fill="#DBEAFE" stroke="#0369A1" strokeWidth={1.2} />
          <path d="M 34 15 L 44 15 L 48 10 L 60 10 L 64 15 L 68 15" fill="none" stroke="#0284C7" strokeWidth={1.3} />
          <path d="M 34 25 L 44 25 L 48 30 L 60 30 L 64 25 L 68 25" fill="none" stroke="#DC2626" strokeWidth={1.3} />
          <text x={36} y={46} textAnchor="middle" className="font-mono text-[7.5px]" fill="#475569">
            {String(component.params.bitrate ?? '500 kbps')}
          </text>
        </g>
      )}

      {/* Monospace Pin Labels inside the Block */}
      {def.ports.map((port) => {
        if (component.type === 'Clock' && port.id === 'clk') {
          return (
            <text
              key={port.id}
              x={width - 6}
              y={port.dy + 3}
              textAnchor="end"
              className="font-mono text-[10px]"
              fill="#334155"
            >
              clk
            </text>
          );
        }
        return (
          <text
            key={port.id}
            x={port.side === 'left' ? 7 : width - 7}
            y={port.dy + 3.5}
            textAnchor={port.side === 'left' ? 'start' : 'end'}
            className="font-mono text-[10px]"
            fill="#1E293B"
          >
            {port.label}
          </text>
        );
      })}

      {/* Terminal Ports */}
      {def.ports.map(renderPortHandle)}
    </g>
  );
};
