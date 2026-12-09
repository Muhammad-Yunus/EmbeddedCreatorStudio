import { McuId, McuTarget } from '../types/psoc';

export const MCU_TARGETS: Record<McuId, McuTarget> = {
  'esp32-s3': {
    id: 'esp32-s3',
    label: 'ESP32-S3 (48-Pin QFN)',
    shortLabel: 'ESP32-S3',
    packageType: 'QFN-48',
    pinCount: 48,
    pioBoard: 'esp32-s3-devkitc-1',
    pioPlatform: 'espressif32',
    idfTarget: 'esp32s3',
    flashBytes: 8 * 1024 * 1024,
    sramBytes: 512 * 1024,
    cpuFreqMhz: 240,
    pins: [
      // Left side (1..12)
      { packagePin: 1, name: 'VDD3P3', side: 'left', capabilities: { power: true } },
      { packagePin: 2, name: 'EN', side: 'left', capabilities: { power: true }, notes: 'Chip Enable' },
      { packagePin: 3, name: 'GPIO1', gpio: 1, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 4, name: 'GPIO2', gpio: 2, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 5, name: 'GPIO3', gpio: 3, side: 'left', capabilities: { adc: 'ADC1', touch: true, strapping: true, rtcWake: true }, notes: 'JTAG signal source strapping' },
      { packagePin: 6, name: 'GPIO4', gpio: 4, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 7, name: 'GPIO5', gpio: 5, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 8, name: 'GPIO6', gpio: 6, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 9, name: 'GPIO7', gpio: 7, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 10, name: 'GPIO8', gpio: 8, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 11, name: 'GPIO9', gpio: 9, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 12, name: 'GND', side: 'left', capabilities: { power: true } },

      // Bottom side (13..24)
      { packagePin: 13, name: 'GPIO10', gpio: 10, side: 'bottom', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 14, name: 'GPIO11', gpio: 11, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 15, name: 'GPIO12', gpio: 12, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 16, name: 'GPIO13', gpio: 13, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 17, name: 'GPIO14', gpio: 14, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 18, name: 'GPIO15', gpio: 15, side: 'bottom', capabilities: { adc: 'ADC2', rtcWake: true }, notes: 'XTAL_32K_P' },
      { packagePin: 19, name: 'GPIO16', gpio: 16, side: 'bottom', capabilities: { adc: 'ADC2', rtcWake: true }, notes: 'XTAL_32K_N' },
      { packagePin: 20, name: 'GPIO17', gpio: 17, side: 'bottom', capabilities: { adc: 'ADC2', rtcWake: true } },
      { packagePin: 21, name: 'GPIO18', gpio: 18, side: 'bottom', capabilities: { adc: 'ADC2', rtcWake: true } },
      { packagePin: 22, name: 'GPIO19', gpio: 19, side: 'bottom', capabilities: { adc: 'ADC2', usbJtag: true, rtcWake: true }, notes: 'USB D-' },
      { packagePin: 23, name: 'GPIO20', gpio: 20, side: 'bottom', capabilities: { adc: 'ADC2', usbJtag: true, rtcWake: true }, notes: 'USB D+' },
      { packagePin: 24, name: 'GPIO21', gpio: 21, side: 'bottom', capabilities: { rtcWake: true } },

      // Right side (25..36, bottom to top in package layout -> rendered 36..25 top to bottom or 25..36)
      { packagePin: 25, name: 'GPIO26', gpio: 26, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal SPI Flash/PSRAM CS1' },
      { packagePin: 26, name: 'GPIO27', gpio: 27, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPIHD' },
      { packagePin: 27, name: 'GPIO28', gpio: 28, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPIWP' },
      { packagePin: 28, name: 'GPIO29', gpio: 29, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPICS0' },
      { packagePin: 29, name: 'GPIO30', gpio: 30, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPICLK' },
      { packagePin: 30, name: 'GPIO31', gpio: 31, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPIQ' },
      { packagePin: 31, name: 'GPIO32', gpio: 32, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'SPID' },
      { packagePin: 32, name: 'GPIO33', gpio: 33, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal PSRAM D4' },
      { packagePin: 33, name: 'GPIO34', gpio: 34, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal PSRAM D5' },
      { packagePin: 34, name: 'GPIO35', gpio: 35, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal PSRAM D6' },
      { packagePin: 35, name: 'GPIO36', gpio: 36, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal PSRAM D7' },
      { packagePin: 36, name: 'GPIO37', gpio: 37, side: 'right', capabilities: { flashPsramConflict: true }, notes: 'Octal PSRAM DQS' },

      // Top side (37..48)
      { packagePin: 37, name: 'GPIO38', gpio: 38, side: 'top', capabilities: {} },
      { packagePin: 38, name: 'GPIO39', gpio: 39, side: 'top', capabilities: {}, notes: 'MTCK' },
      { packagePin: 39, name: 'GPIO40', gpio: 40, side: 'top', capabilities: {}, notes: 'MTDO' },
      { packagePin: 40, name: 'GPIO41', gpio: 41, side: 'top', capabilities: {}, notes: 'MTDI' },
      { packagePin: 41, name: 'GPIO42', gpio: 42, side: 'top', capabilities: {}, notes: 'MTMS' },
      { packagePin: 42, name: 'GPIO43', gpio: 43, side: 'top', capabilities: {}, notes: 'U0TXD' },
      { packagePin: 43, name: 'GPIO44', gpio: 44, side: 'top', capabilities: {}, notes: 'U0RXD' },
      { packagePin: 44, name: 'GPIO45', gpio: 45, side: 'top', capabilities: { strapping: true }, notes: 'VDD_SPI strapping' },
      { packagePin: 45, name: 'GPIO46', gpio: 46, side: 'top', capabilities: { strapping: true, inputOnly: true }, notes: 'Boot mode / ROM print strapping' },
      { packagePin: 46, name: 'GPIO47', gpio: 47, side: 'top', capabilities: {} },
      { packagePin: 47, name: 'GPIO48', gpio: 48, side: 'top', capabilities: {}, notes: 'Onboard RGB WS2812' },
      { packagePin: 48, name: 'GPIO0', gpio: 0, side: 'top', capabilities: { strapping: true, rtcWake: true }, notes: 'Boot mode strapping pin' },
    ],
  },
  'esp32-c6': {
    id: 'esp32-c6',
    label: 'ESP32-C6 (32-Pin QFN)',
    shortLabel: 'ESP32-C6',
    packageType: 'QFN-32',
    pinCount: 32,
    pioBoard: 'esp32-c6-devkitc-1',
    pioPlatform: 'espressif32',
    idfTarget: 'esp32c6',
    flashBytes: 4 * 1024 * 1024,
    sramBytes: 512 * 1024,
    cpuFreqMhz: 160,
    pins: [
      // Left (1..8)
      { packagePin: 1, name: 'VDD3P3', side: 'left', capabilities: { power: true } },
      { packagePin: 2, name: 'EN', side: 'left', capabilities: { power: true } },
      { packagePin: 3, name: 'GPIO0', gpio: 0, side: 'left', capabilities: { adc: 'ADC1', rtcWake: true } },
      { packagePin: 4, name: 'GPIO1', gpio: 1, side: 'left', capabilities: { adc: 'ADC1', rtcWake: true } },
      { packagePin: 5, name: 'GPIO2', gpio: 2, side: 'left', capabilities: { adc: 'ADC1', rtcWake: true } },
      { packagePin: 6, name: 'GPIO3', gpio: 3, side: 'left', capabilities: { adc: 'ADC1', rtcWake: true } },
      { packagePin: 7, name: 'GPIO4', gpio: 4, side: 'left', capabilities: { adc: 'ADC1', strapping: true, rtcWake: true }, notes: 'MTMS / Strapping' },
      { packagePin: 8, name: 'GPIO5', gpio: 5, side: 'left', capabilities: { adc: 'ADC1', strapping: true, rtcWake: true }, notes: 'MTDI / Strapping' },

      // Bottom (9..16)
      { packagePin: 9, name: 'GPIO6', gpio: 6, side: 'bottom', capabilities: { adc: 'ADC1', rtcWake: true } },
      { packagePin: 10, name: 'GPIO7', gpio: 7, side: 'bottom', capabilities: { rtcWake: true } },
      { packagePin: 11, name: 'GPIO8', gpio: 8, side: 'bottom', capabilities: { strapping: true }, notes: 'Boot strapping' },
      { packagePin: 12, name: 'GPIO9', gpio: 9, side: 'bottom', capabilities: { strapping: true }, notes: 'Boot mode button' },
      { packagePin: 13, name: 'GPIO10', gpio: 10, side: 'bottom', capabilities: {} },
      { packagePin: 14, name: 'GPIO11', gpio: 11, side: 'bottom', capabilities: {} },
      { packagePin: 15, name: 'GPIO12', gpio: 12, side: 'bottom', capabilities: { usbJtag: true }, notes: 'USB D-' },
      { packagePin: 16, name: 'GPIO13', gpio: 13, side: 'bottom', capabilities: { usbJtag: true }, notes: 'USB D+' },

      // Right (17..24)
      { packagePin: 17, name: 'GPIO14', gpio: 14, side: 'right', capabilities: {} },
      { packagePin: 18, name: 'GPIO15', gpio: 15, side: 'right', capabilities: { strapping: true }, notes: 'ROM print strapping' },
      { packagePin: 19, name: 'GPIO16', gpio: 16, side: 'right', capabilities: {}, notes: 'U0TXD' },
      { packagePin: 20, name: 'GPIO17', gpio: 17, side: 'right', capabilities: {}, notes: 'U0RXD' },
      { packagePin: 21, name: 'GPIO18', gpio: 18, side: 'right', capabilities: {} },
      { packagePin: 22, name: 'GPIO19', gpio: 19, side: 'right', capabilities: {} },
      { packagePin: 23, name: 'GPIO20', gpio: 20, side: 'right', capabilities: {} },
      { packagePin: 24, name: 'GPIO21', gpio: 21, side: 'right', capabilities: {} },

      // Top (25..32)
      { packagePin: 25, name: 'GPIO22', gpio: 22, side: 'top', capabilities: {} },
      { packagePin: 26, name: 'GPIO23', gpio: 23, side: 'top', capabilities: {} },
      { packagePin: 27, name: 'GPIO24', gpio: 24, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPICS0' },
      { packagePin: 28, name: 'GPIO25', gpio: 25, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPIQ' },
      { packagePin: 29, name: 'GPIO26', gpio: 26, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPIWP' },
      { packagePin: 30, name: 'GPIO27', gpio: 27, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'VDD_SPI' },
      { packagePin: 31, name: 'GPIO28', gpio: 28, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPICLK' },
      { packagePin: 32, name: 'GND', side: 'top', capabilities: { power: true } },
    ],
  },
  esp32: {
    id: 'esp32',
    label: 'ESP32-WROOM-32 (38-Pin)',
    shortLabel: 'ESP32',
    packageType: 'QFN-48',
    pinCount: 38,
    pioBoard: 'esp32dev',
    pioPlatform: 'espressif32',
    idfTarget: 'esp32',
    flashBytes: 4 * 1024 * 1024,
    sramBytes: 320 * 1024,
    cpuFreqMhz: 240,
    pins: [
      // Left (1..10)
      { packagePin: 1, name: '3V3', side: 'left', capabilities: { power: true } },
      { packagePin: 2, name: 'EN', side: 'left', capabilities: { power: true } },
      { packagePin: 3, name: 'GPIO36', gpio: 36, side: 'left', capabilities: { adc: 'ADC1', inputOnly: true, rtcWake: true }, notes: 'VP / Input-Only' },
      { packagePin: 4, name: 'GPIO39', gpio: 39, side: 'left', capabilities: { adc: 'ADC1', inputOnly: true, rtcWake: true }, notes: 'VN / Input-Only' },
      { packagePin: 5, name: 'GPIO34', gpio: 34, side: 'left', capabilities: { adc: 'ADC1', inputOnly: true, rtcWake: true }, notes: 'Input-Only' },
      { packagePin: 6, name: 'GPIO35', gpio: 35, side: 'left', capabilities: { adc: 'ADC1', inputOnly: true, rtcWake: true }, notes: 'Input-Only' },
      { packagePin: 7, name: 'GPIO32', gpio: 32, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 8, name: 'GPIO33', gpio: 33, side: 'left', capabilities: { adc: 'ADC1', touch: true, rtcWake: true } },
      { packagePin: 9, name: 'GPIO25', gpio: 25, side: 'left', capabilities: { adc: 'ADC2', dac: true, rtcWake: true }, notes: 'DAC1' },
      { packagePin: 10, name: 'GPIO26', gpio: 26, side: 'left', capabilities: { adc: 'ADC2', dac: true, rtcWake: true }, notes: 'DAC2' },

      // Bottom (11..19)
      { packagePin: 11, name: 'GPIO27', gpio: 27, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 12, name: 'GPIO14', gpio: 14, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 13, name: 'GPIO12', gpio: 12, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, strapping: true, rtcWake: true }, notes: 'MTDI / Flash voltage strapping' },
      { packagePin: 14, name: 'GND', side: 'bottom', capabilities: { power: true } },
      { packagePin: 15, name: 'GPIO13', gpio: 13, side: 'bottom', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 16, name: 'GPIO9', gpio: 9, side: 'bottom', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash SD2' },
      { packagePin: 17, name: 'GPIO10', gpio: 10, side: 'bottom', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash SD3' },
      { packagePin: 18, name: 'GPIO11', gpio: 11, side: 'bottom', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash CMD' },
      { packagePin: 19, name: 'VIN', side: 'bottom', capabilities: { power: true } },

      // Right (20..29)
      { packagePin: 20, name: 'GPIO23', gpio: 23, side: 'right', capabilities: {} },
      { packagePin: 21, name: 'GPIO22', gpio: 22, side: 'right', capabilities: {} },
      { packagePin: 22, name: 'GPIO1', gpio: 1, side: 'right', capabilities: {}, notes: 'U0TXD' },
      { packagePin: 23, name: 'GPIO3', gpio: 3, side: 'right', capabilities: {}, notes: 'U0RXD' },
      { packagePin: 24, name: 'GPIO21', gpio: 21, side: 'right', capabilities: {} },
      { packagePin: 25, name: 'GPIO19', gpio: 19, side: 'right', capabilities: {} },
      { packagePin: 26, name: 'GPIO18', gpio: 18, side: 'right', capabilities: {} },
      { packagePin: 27, name: 'GPIO5', gpio: 5, side: 'right', capabilities: { strapping: true }, notes: 'Strapping / VSPI CS' },
      { packagePin: 28, name: 'GPIO17', gpio: 17, side: 'right', capabilities: {} },
      { packagePin: 29, name: 'GPIO16', gpio: 16, side: 'right', capabilities: {} },

      // Top (30..38)
      { packagePin: 30, name: 'GPIO4', gpio: 4, side: 'top', capabilities: { adc: 'ADC2', touch: true, rtcWake: true } },
      { packagePin: 31, name: 'GPIO0', gpio: 0, side: 'top', capabilities: { adc: 'ADC2', touch: true, strapping: true, rtcWake: true }, notes: 'Boot strapping' },
      { packagePin: 32, name: 'GPIO2', gpio: 2, side: 'top', capabilities: { adc: 'ADC2', touch: true, strapping: true, rtcWake: true }, notes: 'Boot strapping / LED' },
      { packagePin: 33, name: 'GPIO15', gpio: 15, side: 'top', capabilities: { adc: 'ADC2', touch: true, strapping: true, rtcWake: true }, notes: 'MTDO strapping' },
      { packagePin: 34, name: 'GPIO8', gpio: 8, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash SD1' },
      { packagePin: 35, name: 'GPIO7', gpio: 7, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash SD0' },
      { packagePin: 36, name: 'GPIO6', gpio: 6, side: 'top', capabilities: { flashPsramConflict: true }, notes: 'SPI Flash CLK' },
      { packagePin: 37, name: 'GND', side: 'top', capabilities: { power: true } },
      { packagePin: 38, name: 'GPIO38', gpio: 38, side: 'top', capabilities: { inputOnly: true } },
    ],
  },
};

export const MCU_LIST: McuTarget[] = [
  MCU_TARGETS['esp32-s3'],
  MCU_TARGETS['esp32-c6'],
  MCU_TARGETS.esp32,
];

export function getAvailableGpios(mcuId: McuId): number[] {
  return MCU_TARGETS[mcuId].pins
    .filter((p) => p.gpio !== undefined)
    .map((p) => p.gpio as number)
    .sort((a, b) => a - b);
}

export function getPinDefByGpio(mcuId: McuId, gpio: number) {
  return MCU_TARGETS[mcuId].pins.find((p) => p.gpio === gpio);
}
