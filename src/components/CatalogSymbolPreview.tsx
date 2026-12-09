import React from 'react';
import { COMPONENT_CATALOG } from '../data/componentCatalog';

interface CatalogSymbolPreviewProps {
  type: string;
}

/**
 * Renders a crisp 30x22 Visio/PSoC Creator miniature schematic glyph
 * inside the Component Catalog and Quick Search drawers.
 */
export const CatalogSymbolPreview: React.FC<CatalogSymbolPreviewProps> = ({ type }) => {
  const item = COMPONENT_CATALOG[type];
  if (!item) return null;

  const { shape, headerColor } = item;

  if (shape === 'gate_and' || shape === 'gate_nand') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={1} y1={7} x2={6} y2={7} stroke="#475569" strokeWidth={1.2} />
        <line x1={1} y1={15} x2={6} y2={15} stroke="#475569" strokeWidth={1.2} />
        <path d="M 6 4 L 15 4 A 7 7 0 0 1 15 18 L 6 18 Z" fill="#F8FAFC" stroke="#334155" strokeWidth={1.3} />
        {shape === 'gate_nand' && <circle cx={24} cy={11} r={2} fill="#FFFFFF" stroke="#334155" strokeWidth={1.2} />}
        <line x1={shape === 'gate_nand' ? 26 : 22} y1={11} x2={29} y2={11} stroke="#475569" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'gate_or' || shape === 'gate_nor') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={1} y1={7} x2={7} y2={7} stroke="#475569" strokeWidth={1.2} />
        <line x1={1} y1={15} x2={7} y2={15} stroke="#475569" strokeWidth={1.2} />
        <path d="M 6 4 Q 11 11 6 18 Q 18 18 23 11 Q 18 4 6 4 Z" fill="#F8FAFC" stroke="#334155" strokeWidth={1.3} />
        {shape === 'gate_nor' && <circle cx={24.5} cy={11} r={1.8} fill="#FFFFFF" stroke="#334155" strokeWidth={1.2} />}
        <line x1={shape === 'gate_nor' ? 26.5 : 23} y1={11} x2={29} y2={11} stroke="#475569" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'gate_xor' || shape === 'gate_xnor') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={1} y1={7} x2={6} y2={7} stroke="#475569" strokeWidth={1.2} />
        <line x1={1} y1={15} x2={6} y2={15} stroke="#475569" strokeWidth={1.2} />
        <path d="M 4 4 Q 9 11 4 18" fill="none" stroke="#334155" strokeWidth={1.2} />
        <path d="M 7 4 Q 12 11 7 18 Q 18 18 23 11 Q 18 4 7 4 Z" fill="#F8FAFC" stroke="#334155" strokeWidth={1.3} />
        {shape === 'gate_xnor' && <circle cx={24.5} cy={11} r={1.8} fill="#FFFFFF" stroke="#334155" strokeWidth={1.2} />}
        <line x1={shape === 'gate_xnor' ? 26.5 : 23} y1={11} x2={29} y2={11} stroke="#475569" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'gate_not' || shape === 'gate_buf' || shape === 'gate_schmitt') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={1} y1={11} x2={7} y2={11} stroke="#475569" strokeWidth={1.2} />
        <polygon points="7,4 22,11 7,18" fill="#F8FAFC" stroke="#334155" strokeWidth={1.3} />
        {shape === 'gate_not' && <circle cx={24} cy={11} r={2} fill="#FFFFFF" stroke="#334155" strokeWidth={1.2} />}
        {shape === 'gate_schmitt' && (
          <path d="M 10 13 L 13 13 L 13 9 L 16 9 M 11.5 13 L 11.5 9 L 14.5 9" fill="none" stroke="#0284C7" strokeWidth={1} />
        )}
        <line x1={shape === 'gate_not' ? 26 : 22} y1={11} x2={29} y2={11} stroke="#475569" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'dff' || shape === 'sr_latch') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <rect x={5} y={2} width={20} height={18} rx={1.5} fill="#F8FAFC" stroke="#475569" strokeWidth={1.2} />
        <text x={8} y={9} className="font-mono text-[6px]" fill="#334155">{shape === 'dff' ? 'D' : 'S'}</text>
        <text x={22} y={9} textAnchor="end" className="font-mono text-[6px]" fill="#334155">Q</text>
        {shape === 'dff' ? (
          <polygon points="5,13 9,15.5 5,18" fill="none" stroke="#475569" strokeWidth={1} />
        ) : (
          <text x={8} y={17} className="font-mono text-[6px]" fill="#334155">R</text>
        )}
      </svg>
    );
  }

  if (shape === 'mux' || shape === 'demux') {
    const pts = shape === 'mux' ? '6,2 24,5 24,17 6,20' : '6,5 24,2 24,20 6,17';
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <polygon points={pts} fill={type === 'AMux' ? '#FEF9C3' : '#F8FAFC'} stroke="#475569" strokeWidth={1.3} />
        <line x1={1} y1={7} x2={6} y2={7} stroke="#475569" strokeWidth={1} />
        <line x1={24} y1={11} x2={29} y2={11} stroke="#475569" strokeWidth={1} />
      </svg>
    );
  }

  if (shape === 'resistor' || shape === 'potentiometer') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <path d="M 3 11 L 7 11 L 9 6 L 12 16 L 15 6 L 18 16 L 21 6 L 23 11 L 27 11" fill="none" stroke="#1D4ED8" strokeWidth={1.3} />
        {shape === 'potentiometer' && <path d="M 15 2 L 15 6 M 13 4 L 15 6 L 17 4" fill="none" stroke="#D97706" strokeWidth={1.2} />}
      </svg>
    );
  }

  if (shape === 'capacitor') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={3} y1={11} x2={12} y2={11} stroke="#1D4ED8" strokeWidth={1.3} />
        <line x1={12} y1={4} x2={12} y2={18} stroke="#1D4ED8" strokeWidth={1.7} />
        <line x1={17} y1={4} x2={17} y2={18} stroke="#1D4ED8" strokeWidth={1.7} />
        <line x1={17} y1={11} x2={27} y2={11} stroke="#1D4ED8" strokeWidth={1.3} />
      </svg>
    );
  }

  if (shape === 'inductor') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <path d="M 2 13 L 6 13 A 2.5 3.5 0 0 1 11 13 A 2.5 3.5 0 0 1 16 13 A 2.5 3.5 0 0 1 21 13 A 2.5 3.5 0 0 1 25 13 L 28 13" fill="none" stroke="#1D4ED8" strokeWidth={1.3} />
      </svg>
    );
  }

  if (shape === 'diode') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={2} y1={11} x2={10} y2={11} stroke="#334155" strokeWidth={1.2} />
        <polygon points="10,5 19,11 10,17" fill="#FCA5A5" stroke="#B91C1C" strokeWidth={1.2} />
        <line x1={19} y1={5} x2={19} y2={17} stroke="#B91C1C" strokeWidth={1.6} />
        <line x1={19} y1={11} x2={28} y2={11} stroke="#334155" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'crystal') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        <line x1={2} y1={11} x2={9} y2={11} stroke="#0369A1" strokeWidth={1.2} />
        <line x1={9} y1={5} x2={9} y2={17} stroke="#0369A1" strokeWidth={1.4} />
        <rect x={12} y={5} width={6} height={12} fill="#E0F2FE" stroke="#0369A1" strokeWidth={1.2} />
        <line x1={21} y1={5} x2={21} y2={17} stroke="#0369A1" strokeWidth={1.4} />
        <line x1={21} y1={11} x2={28} y2={11} stroke="#0369A1" strokeWidth={1.2} />
      </svg>
    );
  }

  if (shape === 'vss' || shape === 'vcc') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        {shape === 'vss' ? (
          <>
            <line x1={15} y1={2} x2={15} y2={9} stroke="#1D4ED8" strokeWidth={1.4} />
            <polygon points="7,9 23,9 15,19" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth={1.4} />
          </>
        ) : (
          <>
            <line x1={7} y1={6} x2={23} y2={6} stroke="#DC2626" strokeWidth={2} />
            <line x1={15} y1={6} x2={15} y2={19} stroke="#DC2626" strokeWidth={1.4} />
          </>
        )}
      </svg>
    );
  }

  if (shape === 'pin' || shape === 'isr' || shape === 'vref') {
    return (
      <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
        {shape === 'pin' && (
          <>
            <rect x={4} y={5} width={12} height={12} fill="#FFFFFF" stroke="#475569" strokeWidth={1.3} />
            <line x1={4} y1={5} x2={16} y2={17} stroke="#475569" strokeWidth={1} />
            <line x1={16} y1={5} x2={4} y2={17} stroke="#475569" strokeWidth={1} />
            <line x1={16} y1={11} x2={26} y2={11} stroke="#0F766E" strokeWidth={1.4} />
          </>
        )}
        {shape === 'isr' && (
          <>
            <line x1={3} y1={11} x2={11} y2={11} stroke="#DC2626" strokeWidth={1.4} />
            <rect x={11} y={6} width={10} height={10} rx={1.5} fill="#DC2626" stroke="#991B1B" strokeWidth={1.1} />
          </>
        )}
        {shape === 'vref' && (
          <rect x={4} y={5} width={22} height={12} rx={2} fill="#FEF08A" stroke="#475569" strokeWidth={1.2} />
        )}
      </svg>
    );
  }

  // Standard PSoC rectangular block miniature icon
  return (
    <svg width={30} height={22} viewBox="0 0 30 22" className="shrink-0">
      <rect x={3} y={2} width={24} height={18} rx={1.5} fill="#F1F5F9" stroke="#475569" strokeWidth={1.1} />
      <rect x={3} y={2} width={24} height={5} rx={0.8} fill={headerColor} stroke="#475569" strokeWidth={1.1} />
      {(type === 'Opamp' || type === 'PGA' || type === 'Comparator') && (
        <polygon points="9,9 21,13.5 9,18" fill={type === 'Opamp' ? '#22D3EE' : '#FDE047'} stroke="#334155" strokeWidth={0.9} />
      )}
      {(type === 'ADC_DelSig' || type === 'ADC_SAR' || type === 'DAC') && (
        <polygon points={type === 'DAC' ? '21,9 9,13.5 21,18' : '9,9 21,13.5 9,18'} fill="#BAE6FD" stroke="#0369A1" strokeWidth={0.9} />
      )}
      {(type === 'Clock' || type === 'PWM' || type === 'MCPWM' || type === 'QuadDec' || type === 'RMT_TX' || type === 'Pulse_Gen') && (
        <path d="M 6 16 L 10 16 L 10 10 L 14 10 L 14 16 L 18 16 L 18 10 L 22 10 L 22 16 L 24 16" fill="none" stroke="#0284C7" strokeWidth={1.1} />
      )}
      {(type === 'FIR_Filter' || type === 'PID_Ctrl' || type === 'FFT_Accel') && (
        <path d="M 7 16 L 11 16 L 11 11 L 15 11 L 15 16 L 19 16 L 19 9 L 23 9" fill="none" stroke="#7C3AED" strokeWidth={1.1} />
      )}
      {type === 'Counter' && (
        <path d="M 7 17 L 11 17 L 11 14 L 15 14 L 15 11 L 19 11 L 19 9 L 23 9" fill="none" stroke="#15803D" strokeWidth={1.1} />
      )}
      {(type === 'Control_Reg' || type === 'Status_Reg' || type === 'LUT' || type === 'GDMA') && (
        <>
          <rect x={7} y={10} width={7} height={7} fill="#DCFCE7" stroke="#16A34A" strokeWidth={0.8} />
          <rect x={16} y={10} width={7} height={7} fill="#DBEAFE" stroke="#2563EB" strokeWidth={0.8} />
        </>
      )}
      {type === 'CapSense' && (
        <>
          <line x1={13} y1={10} x2={13} y2={17} stroke="#D97706" strokeWidth={1.4} />
          <line x1={17} y1={10} x2={17} y2={17} stroke="#D97706" strokeWidth={1.4} />
        </>
      )}
      {type === 'Sample_Hold' && (
        <path d="M 7 14 L 12 14 L 17 10 M 19 12 L 23 12 M 19 15 L 23 15" fill="none" stroke="#D97706" strokeWidth={1.1} />
      )}
      {type === 'Watchdog' && (
        <circle cx={15} cy={13.5} r={4} fill="#FEF3C7" stroke="#D97706" strokeWidth={1} />
      )}
      {(type === 'UART' || type === 'SPI_Master' || type === 'I2C_Master' || type === 'CAN_TWAI') && (
        <path d="M 7 12 L 13 12 L 15 16 L 23 16" fill="none" stroke="#0284C7" strokeWidth={1.2} />
      )}
      {(type === 'I2S_RX' || type === 'I2S_TX') && (
        <path d="M 7 14 Q 11 9 15 14 T 23 14" fill="none" stroke="#0284C7" strokeWidth={1.1} />
      )}
      {type === 'ULP_Wakeup' && (
        <path d="M 13 10 A 4 4 0 1 0 18 16 A 3 3 0 1 1 13 10 Z" fill="#0284C7" />
      )}
      {type === 'Thermistor' && (
        <circle cx={15} cy={14} r={3} fill="#EF4444" stroke="#991B1B" strokeWidth={0.8} />
      )}
      {type === 'Char_LCD' && (
        <rect x={7} y={10} width={16} height={7} rx={1} fill="#A3E635" stroke="#4D7C0F" strokeWidth={0.9} />
      )}
    </svg>
  );
};
