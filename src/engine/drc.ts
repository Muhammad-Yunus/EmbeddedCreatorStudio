import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { getPinDefByGpio, MCU_TARGETS } from '../data/mcuTargets';
import { DrcProblem, McuId, SchematicComponent, SchematicWire } from '../types/psoc';

export interface ResourceSummary {
  flashUsedBytes: number;
  flashTotalBytes: number;
  flashPct: string;
  sramUsedBytes: number;
  sramTotalBytes: number;
  sramPct: string;
  usesEspDsp: boolean;
}

export function runElectricalDrc(
  mcuId: McuId,
  components: SchematicComponent[],
  wires: SchematicWire[]
): DrcProblem[] {
  const problems: DrcProblem[] = [];
  const target = MCU_TARGETS[mcuId];

  // Track GPIO usage to detect conflicts
  const gpioUsers = new Map<number, SchematicComponent[]>();

  for (const comp of components) {
    if (comp.gpio !== undefined) {
      const list = gpioUsers.get(comp.gpio) ?? [];
      list.push(comp);
      gpioUsers.set(comp.gpio, list);

      const pinDef = getPinDefByGpio(mcuId, comp.gpio);
      if (!pinDef) {
        problems.push({
          id: `drc_invalid_gpio_${comp.id}`,
          severity: 'error',
          componentId: comp.id,
          instanceName: comp.instanceName,
          gpio: comp.gpio,
          message: `GPIO${comp.gpio} does not exist on ${target.label}.`,
          suggestion: `Reassign ${comp.instanceName} to a valid GPIO in Pin Planner.`,
        });
        continue;
      }

      if (pinDef.capabilities.flashPsramConflict) {
        problems.push({
          id: `drc_flash_${comp.id}`,
          severity: 'error',
          componentId: comp.id,
          instanceName: comp.instanceName,
          gpio: comp.gpio,
          message: `GPIO${comp.gpio} on ${comp.instanceName} is reserved for internal SPI Flash / PSRAM.`,
          suggestion: `Move ${comp.instanceName} off GPIO${comp.gpio} to prevent boot crash.`,
        });
      }

      if (pinDef.capabilities.strapping) {
        problems.push({
          id: `drc_strap_${comp.id}`,
          severity: 'warning',
          componentId: comp.id,
          instanceName: comp.instanceName,
          gpio: comp.gpio,
          message: `GPIO${comp.gpio} (${comp.instanceName}) is a boot strapping pin (${pinDef.notes || 'boot mode'}).`,
          suggestion: `Ensure external pull resistors do not alter boot state at reset.`,
        });
      }

      const dir = String(comp.params.direction ?? 'Output');
      if (pinDef.capabilities.inputOnly && (dir === 'Output' || dir === 'Bidirectional')) {
        problems.push({
          id: `drc_inputonly_${comp.id}`,
          severity: 'error',
          componentId: comp.id,
          instanceName: comp.instanceName,
          gpio: comp.gpio,
          message: `GPIO${comp.gpio} is input-only on ${target.shortLabel}, but ${comp.instanceName} is configured as ${dir}.`,
          suggestion: `Switch ${comp.instanceName} to a bidirectional GPIO.`,
        });
      }

      if (pinDef.capabilities.usbJtag) {
        problems.push({
          id: `drc_usbjtag_${comp.id}`,
          severity: 'info',
          componentId: comp.id,
          instanceName: comp.instanceName,
          gpio: comp.gpio,
          message: `GPIO${comp.gpio} (${comp.instanceName}) shares USB-JTAG/Serial D+/D- pins.`,
          suggestion: `Using GPIO${comp.gpio} disables native USB CDC serial debugging.`,
        });
      }

      // Check analog pin compatibility
      const isAnalogPin =
        comp.params.signalType === 'analog' ||
        dir === 'Analog' ||
        wires.some(
          (w) =>
            w.domain === 'analog' &&
            (w.fromCompId === comp.id || w.toCompId === comp.id)
        );

      if (isAnalogPin) {
        const connectedToAdcOrCap = wires.some((w) => {
          if (w.fromCompId !== comp.id && w.toCompId !== comp.id) return false;
          const otherId = w.fromCompId === comp.id ? w.toCompId : w.fromCompId;
          const other = components.find((c) => c.id === otherId);
          return (
            other &&
            ['ADC_DelSig', 'ADC_SAR', 'PGA', 'CapSense'].includes(other.type)
          );
        });

        if (!pinDef.capabilities.adc) {
          if (connectedToAdcOrCap) {
            problems.push({
              id: `drc_noadc_${comp.id}`,
              severity: 'error',
              componentId: comp.id,
              instanceName: comp.instanceName,
              gpio: comp.gpio,
              message: `GPIO${comp.gpio} (${comp.instanceName}) has no ADC/Touch analog mux on ${target.shortLabel}.`,
              suggestion: `Assign ${comp.instanceName} to an ADC1-capable GPIO.`,
            });
          }
        } else if (
          pinDef.capabilities.adc === 'ADC2' &&
          (dir === 'Analog' || connectedToAdcOrCap) &&
          !(pinDef.capabilities.dac && dir === 'Output')
        ) {
          problems.push({
            id: `drc_adc2_${comp.id}`,
            severity: 'warning',
            componentId: comp.id,
            instanceName: comp.instanceName,
            gpio: comp.gpio,
            message: `GPIO${comp.gpio} (${comp.instanceName}) uses ADC2, which conflicts with Wi-Fi driver.`,
            suggestion: `Prefer ADC1 pins if Wi-Fi radio will be enabled.`,
          });
        }
      }
    } else if (comp.type === 'Pin') {
      problems.push({
        id: `drc_unassigned_pin_${comp.id}`,
        severity: 'warning',
        componentId: comp.id,
        instanceName: comp.instanceName,
        message: `Physical pin ${comp.instanceName} has no GPIO number assigned.`,
        suggestion: `Select a GPIO in Component Properties or Pin Planner.`,
      });
    }

    // Check CapSense support on ESP32-C6
    if (comp.type === 'CapSense' && mcuId === 'esp32-c6') {
      problems.push({
        id: `drc_nocap_${comp.id}`,
        severity: 'error',
        componentId: comp.id,
        instanceName: comp.instanceName,
        message: `${target.shortLabel} does not have hardware CapSense touch_pad peripheral.`,
        suggestion: `Switch Target MCU to ESP32-S3 or ESP32 for hardware CapSense.`,
      });
    }

    // Check hardware 8-bit VDAC support (classic ESP32 only; S3/C6 synthesize via 100kHz LEDC PWM DAC)
    if (comp.type === 'DAC' && mcuId !== 'esp32') {
      problems.push({
        id: `drc_dac_emulated_${comp.id}`,
        severity: 'info',
        componentId: comp.id,
        instanceName: comp.instanceName,
        message: `${target.shortLabel} lacks dedicated 8-bit VDAC; ${comp.instanceName} synthesizes analog output via 100 kHz LEDC PWM.`,
        suggestion: `Add an external RC low-pass filter (Resistor + Capacitor) on the output pin or target ESP32 for native DAC.`,
      });
    }

    // Check unconnected clock on timed digital blocks
    if (['PWM', 'MCPWM', 'Counter', 'RMT_TX'].includes(comp.type)) {
      const hasClock = wires.some(
        (w) => w.toCompId === comp.id && w.toPortId === 'clock'
      );
      if (!hasClock) {
        problems.push({
          id: `drc_noclock_${comp.id}`,
          severity: 'info',
          componentId: comp.id,
          instanceName: comp.instanceName,
          message: `${comp.instanceName}.clock is floating; defaulting to internal APB 80 MHz divider.`,
          suggestion: `Connect a Clock block for explicit schematic timing visibility.`,
        });
      }
    }
    // Validate peripheral-level pinMap overrides (UART/SPI/I2C/CAN_TWAI/I2S)
    if (comp.pinMap) {
      for (const [portId, mapGpio] of Object.entries(comp.pinMap)) {
        if (mapGpio === undefined || mapGpio === null) continue;
        const list = gpioUsers.get(mapGpio) ?? [];
        list.push(comp);
        gpioUsers.set(mapGpio, list);

        const pDef = getPinDefByGpio(mcuId, mapGpio);
        if (!pDef) {
          problems.push({
            id: `drc_invalid_pinmap_${comp.id}_${portId}`,
            severity: 'error',
            componentId: comp.id,
            instanceName: comp.instanceName,
            gpio: mapGpio,
            message: `${comp.instanceName}.${portId} mapped to GPIO${mapGpio}, which does not exist on ${target.label}.`,
            suggestion: `Reassign ${comp.instanceName}.${portId} to a valid GPIO.`,
          });
        } else if (pDef.capabilities.flashPsramConflict) {
          problems.push({
            id: `drc_flash_pinmap_${comp.id}_${portId}`,
            severity: 'error',
            componentId: comp.id,
            instanceName: comp.instanceName,
            gpio: mapGpio,
            message: `${comp.instanceName}.${portId} on GPIO${mapGpio} conflicts with internal SPI Flash / PSRAM.`,
            suggestion: `Move ${comp.instanceName}.${portId} to an available GPIO.`,
          });
        }
      }
    }
  }

  // Duplicate GPIO check
  for (const [gpio, users] of gpioUsers.entries()) {
    if (users.length > 1) {
      problems.push({
        id: `drc_dup_gpio_${gpio}`,
        severity: 'error',
        gpio,
        componentId: users[0].id,
        instanceName: users.map((u) => u.instanceName).join(', '),
        message: `GPIO${gpio} contention: assigned to multiple pins (${users.map((u) => u.instanceName).join(' & ')}).`,
        suggestion: `Assign unique GPIO numbers in the Pin Planner.`,
      });
    }
  }

  return problems;
}

export function estimateResources(
  mcuId: McuId,
  components: SchematicComponent[]
): ResourceSummary {
  const target = MCU_TARGETS[mcuId];
  // Base Arduino-ESP32 + FreeRTOS + Serial footprint
  let flash = 186400;
  let sram = 29480;

  let usesEspDsp = false;

  for (const c of components) {
    const def = COMPONENT_CATALOG[c.type];
    if (!def) continue;
    flash += def.flashEstimate;
    sram += def.sramEstimate;
    if (c.type === 'FIR_Filter' || c.type === 'FFT_Accel' || c.type === 'PID_Ctrl') {
      usesEspDsp = true;
    }
  }

  if (usesEspDsp) {
    flash += 14200;
    sram += 2048;
  }

  // Use 2MB app partition size for realistic % display (like 214,560 / 2MB = 10.2%)
  const appPartitionBytes = 2097152;
  const flashPct = ((flash / appPartitionBytes) * 100).toFixed(1);
  const sramPct = ((sram / target.sramBytes) * 100).toFixed(1);

  return {
    flashUsedBytes: flash,
    flashTotalBytes: appPartitionBytes,
    flashPct,
    sramUsedBytes: sram,
    sramTotalBytes: target.sramBytes,
    sramPct,
    usesEspDsp,
  };
}
