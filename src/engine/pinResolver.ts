import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { getPinDefByGpio } from '../data/mcuTargets';
import { McuId, McuPinDef, SchematicComponent, SchematicWire } from '../types/psoc';

export interface ResolvedPinBinding {
  key: string;
  compId: string;
  instanceName: string;
  compType: string;
  portId?: string;
  signalName: string;
  gpio?: number;
  direction: string;
  source: 'pin_block' | 'comp_gpio' | 'comp_pinmap';
  pinDef?: McuPinDef;
  connectedPeripherals: string[];
}

/**
 * Single source of truth for all GPIO allocations across the schematic:
 * - Physical `Pin` blocks (`comp.gpio`)
 * - Direct peripheral `comp.gpio` (e.g. DAC, CapSense)
 * - Multi-pin peripherals using `comp.pinMap` (e.g. UART, I2C, SPI, CAN_TWAI)
 */
export function resolvePinMappings(
  mcuId: McuId,
  components: SchematicComponent[],
  wires: SchematicWire[]
): ResolvedPinBinding[] {
  const bindings: ResolvedPinBinding[] = [];

  for (const comp of components) {
    if (comp.type === 'Pin') {
      const connectedPeripherals = Array.from(
        new Set(
          wires
            .filter((w) => w.fromCompId === comp.id || w.toCompId === comp.id)
            .map((w) => {
              const otherId = w.fromCompId === comp.id ? w.toCompId : w.fromCompId;
              const otherPort = w.fromCompId === comp.id ? w.toPortId : w.fromPortId;
              const other = components.find((c) => c.id === otherId);
              return other ? `${other.instanceName}.${otherPort}` : '';
            })
            .filter(Boolean)
        )
      );

      const dir = String(comp.params.direction ?? 'Output');
      const sigName = comp.signalAlias?.trim() || comp.instanceName;
      bindings.push({
        key: `${comp.id}:gpio`,
        compId: comp.id,
        instanceName: comp.instanceName,
        compType: comp.type,
        signalName: sigName,
        gpio: comp.gpio,
        direction: dir,
        source: 'pin_block',
        pinDef: comp.gpio !== undefined ? getPinDefByGpio(mcuId, comp.gpio) : undefined,
        connectedPeripherals,
      });
      continue;
    }

    if (comp.gpio !== undefined) {
      const def = COMPONENT_CATALOG[comp.type];
      const sigName = comp.signalAlias?.trim() || comp.instanceName;
      bindings.push({
        key: `${comp.id}:gpio`,
        compId: comp.id,
        instanceName: comp.instanceName,
        compType: comp.type,
        signalName: sigName,
        gpio: comp.gpio,
        direction: def?.category === 'analog' ? 'Analog' : 'Peripheral',
        source: 'comp_gpio',
        pinDef: getPinDefByGpio(mcuId, comp.gpio),
        connectedPeripherals: [`${comp.instanceName}`],
      });
    }

    if (comp.pinMap) {
      for (const [portId, gpio] of Object.entries(comp.pinMap)) {
        if (gpio === undefined || gpio === null || Number.isNaN(Number(gpio))) continue;
        const gNum = Number(gpio);
        bindings.push({
          key: `${comp.id}:pinMap:${portId}`,
          compId: comp.id,
          instanceName: comp.instanceName,
          compType: comp.type,
          portId,
          signalName: `${comp.instanceName}_${portId.toUpperCase()}`,
          gpio: gNum,
          direction: 'Peripheral',
          source: 'comp_pinmap',
          pinDef: getPinDefByGpio(mcuId, gNum),
          connectedPeripherals: [`${comp.instanceName}.${portId}`],
        });
      }
    }
  }

  return bindings;
}

/**
 * Computes which GPIOs are occupied by peripherals through either direct pinMap/gpio
 * or wired Pin blocks.
 */
export function buildActiveGpioMap(
  mcuId: McuId,
  components: SchematicComponent[],
  wires: SchematicWire[]
): Map<number, ResolvedPinBinding[]> {
  const map = new Map<number, ResolvedPinBinding[]>();
  const all = resolvePinMappings(mcuId, components, wires);
  for (const b of all) {
    if (b.gpio === undefined) continue;
    const list = map.get(b.gpio) ?? [];
    list.push(b);
    map.set(b.gpio, list);
  }
  return map;
}
