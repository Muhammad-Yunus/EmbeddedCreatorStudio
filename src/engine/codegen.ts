import { MCU_TARGETS } from '../data/mcuTargets';
import {
  BuildBackendId,
  GeneratedFile,
  McuId,
  SchematicComponent,
  SchematicWire,
} from '../types/psoc';

function sanitizeIdent(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9_]/g, '_');
  return /^[0-9]/.test(clean) ? `C_${clean}` : clean;
}

function parseFreqHz(label: string): number {
  const s = label.trim().toLowerCase();
  const num = parseFloat(s) || 10;
  if (s.includes('mhz')) return Math.round(num * 1_000_000);
  if (s.includes('khz')) return Math.round(num * 1_000);
  return Math.round(num);
}

/**
 * Traverses schematic netlist wires from a component port to find a connected physical Pin GPIO.
 */
function findConnectedPinGpio(
  compId: string,
  portId: string,
  components: SchematicComponent[],
  wires: SchematicWire[]
): number | null {
  const originComp = components.find((x) => x.id === compId);
  if (originComp?.pinMap && originComp.pinMap[portId] !== undefined) {
    return originComp.pinMap[portId];
  }
  if (originComp?.type === 'DAC' && originComp.gpio !== undefined) {
    return originComp.gpio;
  }

  const visited = new Set<string>();
  const queue: { cid: string; pid: string }[] = [{ cid: compId, pid: portId }];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const key = `${curr.cid}:${curr.pid}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const c = components.find((x) => x.id === curr.cid);
    if (c && c.type === 'Pin' && c.gpio !== undefined) {
      return c.gpio;
    }

    // Traverse single-channel signal pass-through blocks
    if (c) {
      if (c.type === 'FIR_Filter' && curr.pid === 'in') {
        queue.push({ cid: c.id, pid: 'out' });
      } else if (c.type === 'Opamp' && (curr.pid === 'in_p' || curr.pid === 'in_n')) {
        queue.push({ cid: c.id, pid: 'out' });
      } else if (c.type === 'PGA' && curr.pid === 'vin') {
        queue.push({ cid: c.id, pid: 'vout' });
      } else if ((c.type === 'BUF' || c.type === 'Schmitt_Trigger') && curr.pid === 'a') {
        queue.push({ cid: c.id, pid: 'y' });
      }
    }

    for (const w of wires) {
      if (w.fromCompId === curr.cid && w.fromPortId === curr.pid) {
        queue.push({ cid: w.toCompId, pid: w.toPortId });
        const target = components.find((x) => x.id === w.toCompId);
        if (target?.type === 'Pin') {
          queue.push({ cid: target.id, pid: 'sig' });
          queue.push({ cid: target.id, pid: 'sig_r' });
        }
      } else if (w.toCompId === curr.cid && w.toPortId === curr.pid) {
        queue.push({ cid: w.fromCompId, pid: w.fromPortId });
        const src = components.find((x) => x.id === w.fromCompId);
        if (src?.type === 'Pin') {
          queue.push({ cid: src.id, pid: 'sig' });
          queue.push({ cid: src.id, pid: 'sig_r' });
        }
      }
    }
  }
  return null;
}

/**
 * Finds the upstream component & port connected to an input port.
 */
function findUpstreamSource(
  compId: string,
  portId: string,
  wires: SchematicWire[],
  components: SchematicComponent[]
): { comp: SchematicComponent; portId: string } | null {
  const w = wires.find((x) => x.toCompId === compId && x.toPortId === portId);
  if (!w) return null;
  const comp = components.find((c) => c.id === w.fromCompId);
  if (!comp) return null;
  return { comp, portId: w.fromPortId };
}

function generateComponentFiles(
  comp: SchematicComponent,
  components: SchematicComponent[],
  wires: SchematicWire[],
  mcuId: McuId
): GeneratedFile[] {
  const id = sanitizeIdent(comp.instanceName);
  const idLower = id.toLowerCase();
  const guard = `CY_GEN_${id.toUpperCase()}_H`;

  if (
    [
      'Pin',
      'Vref',
      'Vss',
      'Vcc',
      'Resistor',
      'Capacitor',
      'Inductor',
      'Diode',
      'Potentiometer',
      'Crystal',
      'AND',
      'OR',
      'XOR',
      'NOT',
      'NAND',
      'NOR',
      'XNOR',
      'BUF',
      'Schmitt_Trigger',
      'DFF',
      'SR_Latch',
      'Mux',
      'Demux',
      'AMux',
      'ISR',
    ].includes(comp.type)
  ) {
    return [];
  }

  let hContent = '';
  let cppContent = '';

  switch (comp.type) {
    case 'PWM': {
      const outGpio =
        findConnectedPinGpio(comp.id, 'pwm1', components, wires) ?? 4;
      const outGpio2 =
        findConnectedPinGpio(comp.id, 'pwm2', components, wires) ?? -1;
      const freq = Number(comp.params.freqHz ?? 25000);
      const resStr = String(comp.params.resolutionBits ?? '10-bit');
      const bits = parseInt(resStr, 10) || 10;
      const dutyPct = Number(comp.params.dutyPercent ?? 50);
      const maxVal = (1 << bits) - 1;
      const initDuty = Math.round((dutyPct / 100) * maxVal);
      const ch = String(comp.params.channel ?? 'LEDC_CHANNEL_0');

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include "driver/ledc.h"

#define ${id.toUpperCase()}_GPIO        ${outGpio}
#define ${id.toUpperCase()}_GPIO2       ${outGpio2}
#define ${id.toUpperCase()}_FREQ_HZ     ${freq}
#define ${id.toUpperCase()}_RES_BITS    ${bits}
#define ${id.toUpperCase()}_MAX_COMPARE ${maxVal}

void ${id}_Start(void);
void ${id}_Stop(void);
void ${id}_WriteCompare(uint32_t compare);
void ${id}_WriteDutyPercent(float percent);
uint32_t ${id}_ReadCompare(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static ledc_channel_t s_${idLower}_ch = ${ch};
static uint32_t s_${idLower}_duty = ${initDuty};

void ${id}_Start(void) {
    ledc_timer_config_t timer_conf = {};
    timer_conf.speed_mode       = LEDC_LOW_SPEED_MODE;
    timer_conf.duty_resolution  = (ledc_timer_bit_t)${bits};
    timer_conf.timer_num        = LEDC_TIMER_0;
    timer_conf.freq_hz          = ${freq};
    timer_conf.clk_cfg          = LEDC_AUTO_CLK;
    ledc_timer_config(&timer_conf);

    ledc_channel_config_t ch_conf = {};
    ch_conf.gpio_num   = ${outGpio};
    ch_conf.speed_mode = LEDC_LOW_SPEED_MODE;
    ch_conf.channel    = s_${idLower}_ch;
    ch_conf.intr_type  = LEDC_INTR_DISABLE;
    ch_conf.timer_sel  = LEDC_TIMER_0;
    ch_conf.duty       = s_${idLower}_duty;
    ch_conf.hpoint     = 0;
    ledc_channel_config(&ch_conf);
}

void ${id}_Stop(void) {
    ledc_stop(LEDC_LOW_SPEED_MODE, s_${idLower}_ch, 0);
}

void ${id}_WriteCompare(uint32_t compare) {
    if (compare > ${maxVal}U) compare = ${maxVal}U;
    s_${idLower}_duty = compare;
    ledc_set_duty(LEDC_LOW_SPEED_MODE, s_${idLower}_ch, compare);
    ledc_update_duty(LEDC_LOW_SPEED_MODE, s_${idLower}_ch);
}

void ${id}_WriteDutyPercent(float percent) {
    if (percent < 0.0f) percent = 0.0f;
    if (percent > 100.0f) percent = 100.0f;
    uint32_t counts = (uint32_t)((percent / 100.0f) * (float)${maxVal});
    ${id}_WriteCompare(counts);
}

uint32_t ${id}_ReadCompare(void) {
    return s_${idLower}_duty;
}
`;
      break;
    }

    case 'MCPWM': {
      const gpioH =
        findConnectedPinGpio(comp.id, 'pwmH', components, wires) ?? 14;
      const gpioL =
        findConnectedPinGpio(comp.id, 'pwmL', components, wires) ?? 15;
      const freq = Math.max(100, Number(comp.params.freqHz ?? 20000));
      const dt = Number(comp.params.deadtimeNs ?? 250);
      const duty = Number(comp.params.dutyPercent ?? 40);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/mcpwm_prelude.h"

#define ${id.toUpperCase()}_GPIO_H      ${gpioH}
#define ${id.toUpperCase()}_GPIO_L      ${gpioL}
#define ${id.toUpperCase()}_FREQ_HZ     ${freq}
#define ${id.toUpperCase()}_DEADTIME_NS ${dt}

void ${id}_Start(void);
void ${id}_SetDuty(float percent);
void ${id}_EmergencyBrake(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static mcpwm_cmpr_handle_t s_${idLower}_cmpr = NULL;
static mcpwm_gen_handle_t s_${idLower}_gen_h = NULL;
static mcpwm_gen_handle_t s_${idLower}_gen_l = NULL;
static const uint32_t s_${idLower}_period_ticks = 10000000U / ${freq}U;

void ${id}_Start(void) {
    mcpwm_timer_handle_t timer = NULL;
    mcpwm_timer_config_t timer_cfg = {};
    timer_cfg.group_id = 0;
    timer_cfg.clk_src = MCPWM_TIMER_CLK_SRC_DEFAULT;
    timer_cfg.resolution_hz = 10000000;
    timer_cfg.count_mode = MCPWM_TIMER_COUNT_MODE_UP;
    timer_cfg.period_ticks = s_${idLower}_period_ticks;
    mcpwm_new_timer(&timer_cfg, &timer);

    mcpwm_oper_handle_t oper = NULL;
    mcpwm_operator_config_t oper_cfg = {};
    oper_cfg.group_id = 0;
    mcpwm_new_operator(&oper_cfg, &oper);
    mcpwm_operator_connect_timer(oper, timer);

    mcpwm_comparator_config_t cmpr_cfg = {};
    cmpr_cfg.flags.update_cmp_on_tez = true;
    mcpwm_new_comparator(oper, &cmpr_cfg, &s_${idLower}_cmpr);
    mcpwm_comparator_set_compare_value(
        s_${idLower}_cmpr,
        (uint32_t)((float)s_${idLower}_period_ticks * (${duty}.0f / 100.0f))
    );

    mcpwm_generator_config_t gen_h_cfg = {};
    gen_h_cfg.gen_gpio_num = ${gpioH};
    mcpwm_generator_config_t gen_l_cfg = {};
    gen_l_cfg.gen_gpio_num = ${gpioL};
    mcpwm_new_generator(oper, &gen_h_cfg, &s_${idLower}_gen_h);
    mcpwm_new_generator(oper, &gen_l_cfg, &s_${idLower}_gen_l);

    mcpwm_dead_time_config_t dt_cfg = {};
    dt_cfg.posedge_delay_ticks = ${Math.max(1, Math.round(dt / 100))};
    dt_cfg.negedge_delay_ticks = ${Math.max(1, Math.round(dt / 100))};
    mcpwm_generator_set_dead_time(s_${idLower}_gen_h, s_${idLower}_gen_l, &dt_cfg);

    mcpwm_timer_enable(timer);
    mcpwm_timer_start_stop(timer, MCPWM_TIMER_START_NO_STOP);
}

void ${id}_SetDuty(float percent) {
    if (!s_${idLower}_cmpr) return;
    if (percent < 0.0f) percent = 0.0f;
    if (percent > 100.0f) percent = 100.0f;
    mcpwm_comparator_set_compare_value(
        s_${idLower}_cmpr,
        (uint32_t)((float)s_${idLower}_period_ticks * (percent / 100.0f))
    );
}

void ${id}_EmergencyBrake(void) {
    if (s_${idLower}_gen_h) mcpwm_generator_set_force_level(s_${idLower}_gen_h, 0, true);
    if (s_${idLower}_gen_l) mcpwm_generator_set_force_level(s_${idLower}_gen_l, 0, true);
}
`;
      break;
    }

    case 'Counter': {
      const sigGpio = findConnectedPinGpio(comp.id, 'clock', components, wires) ?? 4;
      const period = Number(comp.params.period ?? 1000);
      const isUp = String(comp.params.direction ?? 'Up') === 'Up';

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/pulse_cnt.h"

#define ${id.toUpperCase()}_GPIO   ${sigGpio}
#define ${id.toUpperCase()}_PERIOD ${period}

void ${id}_Start(void);
int32_t ${id}_ReadCounter(void);
void ${id}_ClearCounter(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static pcnt_unit_handle_t s_${idLower}_unit = NULL;

void ${id}_Start(void) {
    pcnt_unit_config_t unit_cfg = {};
    unit_cfg.low_limit = -${period};
    unit_cfg.high_limit = ${period};
    pcnt_new_unit(&unit_cfg, &s_${idLower}_unit);

    pcnt_chan_config_t chan_cfg = {};
    chan_cfg.edge_gpio_num = ${sigGpio};
    chan_cfg.level_gpio_num = -1;
    pcnt_channel_handle_t chan = NULL;
    pcnt_new_channel(s_${idLower}_unit, &chan_cfg, &chan);

    pcnt_channel_set_edge_action(
        chan,
        ${isUp ? 'PCNT_CHANNEL_EDGE_ACTION_INCREASE' : 'PCNT_CHANNEL_EDGE_ACTION_DECREASE'},
        PCNT_CHANNEL_EDGE_ACTION_HOLD
    );

    pcnt_unit_enable(s_${idLower}_unit);
    pcnt_unit_clear_count(s_${idLower}_unit);
    pcnt_unit_start(s_${idLower}_unit);
}

int32_t ${id}_ReadCounter(void) {
    int count = 0;
    if (s_${idLower}_unit) {
        pcnt_unit_get_count(s_${idLower}_unit, &count);
    }
    return (int32_t)count;
}

void ${id}_ClearCounter(void) {
    if (s_${idLower}_unit) {
        pcnt_unit_clear_count(s_${idLower}_unit);
    }
}
`;
      break;
    }

    case 'QuadDec': {
      const gpioA = findConnectedPinGpio(comp.id, 'quadA', components, wires) ?? 5;
      const gpioB = findConnectedPinGpio(comp.id, 'quadB', components, wires) ?? 6;
      const filterNs = Number(comp.params.glitchFilterNs ?? 1000);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/pulse_cnt.h"

#define ${id.toUpperCase()}_GPIO_A ${gpioA}
#define ${id.toUpperCase()}_GPIO_B ${gpioB}

void ${id}_Start(void);
int32_t ${id}_GetCount(void);
void ${id}_SetCount(int32_t zero_reset);

#endif
`;
      cppContent = `#include "${idLower}.h"

static pcnt_unit_handle_t s_${idLower}_unit = NULL;

void ${id}_Start(void) {
    pcnt_unit_config_t unit_cfg = {};
    unit_cfg.low_limit = -32768;
    unit_cfg.high_limit = 32767;
    pcnt_new_unit(&unit_cfg, &s_${idLower}_unit);

    pcnt_glitch_filter_config_t filter_cfg = {};
    filter_cfg.max_glitch_ns = ${filterNs};
    pcnt_unit_set_glitch_filter(s_${idLower}_unit, &filter_cfg);

    pcnt_chan_config_t chan_a_cfg = {};
    chan_a_cfg.edge_gpio_num = ${gpioA};
    chan_a_cfg.level_gpio_num = ${gpioB};
    pcnt_channel_handle_t chan_a = NULL;
    pcnt_new_channel(s_${idLower}_unit, &chan_a_cfg, &chan_a);

    pcnt_channel_set_edge_action(chan_a, PCNT_CHANNEL_EDGE_ACTION_DECREASE, PCNT_CHANNEL_EDGE_ACTION_INCREASE);
    pcnt_channel_set_level_action(chan_a, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);

    pcnt_chan_config_t chan_b_cfg = {};
    chan_b_cfg.edge_gpio_num = ${gpioB};
    chan_b_cfg.level_gpio_num = ${gpioA};
    pcnt_channel_handle_t chan_b = NULL;
    pcnt_new_channel(s_${idLower}_unit, &chan_b_cfg, &chan_b);

    pcnt_channel_set_edge_action(chan_b, PCNT_CHANNEL_EDGE_ACTION_INCREASE, PCNT_CHANNEL_EDGE_ACTION_DECREASE);
    pcnt_channel_set_level_action(chan_b, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);

    pcnt_unit_enable(s_${idLower}_unit);
    pcnt_unit_clear_count(s_${idLower}_unit);
    pcnt_unit_start(s_${idLower}_unit);
}

int32_t ${id}_GetCount(void) {
    int count = 0;
    if (s_${idLower}_unit) {
        pcnt_unit_get_count(s_${idLower}_unit, &count);
    }
    return (int32_t)count;
}

void ${id}_SetCount(int32_t zero_reset) {
    (void)zero_reset;
    if (s_${idLower}_unit) {
        pcnt_unit_clear_count(s_${idLower}_unit);
    }
}
`;
      break;
    }

    case 'ADC_DelSig':
    case 'ADC_SAR': {
      const inPort = comp.type === 'ADC_DelSig' ? 'v_in_p' : 'vplus';
      const inGpio =
        findConnectedPinGpio(comp.id, inPort, components, wires) ?? 1;
      const rate = Number(comp.params.sampleRateHz ?? 10000);
      const chIdx = Math.max(0, Math.min(9, inGpio - 1));
      const unitStr = String(comp.params.adcUnit ?? 'ADC_UNIT_1');

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "esp_adc/adc_oneshot.h"

#define ${id.toUpperCase()}_GPIO         ${inGpio}
#define ${id.toUpperCase()}_SAMPLE_HZ    ${rate}

void ${id}_Start(void);
int32_t ${id}_ReadRaw(void);
float ${id}_ReadVolts(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static adc_oneshot_unit_handle_t s_${idLower}_handle = NULL;
static const adc_channel_t s_${idLower}_ch = (adc_channel_t)${chIdx};

void ${id}_Start(void) {
    adc_oneshot_unit_init_cfg_t init_cfg = {};
    init_cfg.unit_id = ${unitStr};
    init_cfg.ulp_mode = ADC_ULP_MODE_DISABLE;
    if (s_${idLower}_handle == NULL) {
        adc_oneshot_new_unit(&init_cfg, &s_${idLower}_handle);
    }
    adc_oneshot_chan_cfg_t chan_cfg = {};
    chan_cfg.atten = ADC_ATTEN_DB_12;
    chan_cfg.bitwidth = ADC_BITWIDTH_DEFAULT;
    adc_oneshot_config_channel(s_${idLower}_handle, s_${idLower}_ch, &chan_cfg);
}

int32_t ${id}_ReadRaw(void) {
    int raw = 0;
    if (s_${idLower}_handle) {
        adc_oneshot_read(s_${idLower}_handle, s_${idLower}_ch, &raw);
    }
    return (int32_t)raw;
}

float ${id}_ReadVolts(void) {
    int32_t raw = ${id}_ReadRaw();
    return ((float)raw / 4095.0f) * 3.10f;
}
`;
      break;
    }

    case 'Opamp':
    case 'PGA':
    case 'Comparator': {
      const inPort = comp.type === 'PGA' ? 'vin' : 'in_p';
      const inGpio = findConnectedPinGpio(comp.id, inPort, components, wires) ?? 2;
      const chIdx = Math.max(0, Math.min(9, inGpio - 1));
      const gainVal = parseFloat(String(comp.params.gain ?? '8x')) || 1;
      const thrV = Number(comp.params.thresholdV ?? 0.5);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include "esp_adc/adc_oneshot.h"

void ${id}_Start(void);
float ${id}_ReadVolts(void);
${comp.type === 'Comparator' ? `bool ${id}_GetCompare(void);` : ''}

#endif
`;
      cppContent = `#include "${idLower}.h"

static adc_oneshot_unit_handle_t s_${idLower}_adc = NULL;
static const adc_channel_t s_${idLower}_ch = (adc_channel_t)${chIdx};

void ${id}_Start(void) {
    adc_oneshot_unit_init_cfg_t init_cfg = {};
    init_cfg.unit_id = ADC_UNIT_1;
    init_cfg.ulp_mode = ADC_ULP_MODE_DISABLE;
    if (!s_${idLower}_adc) {
        adc_oneshot_new_unit(&init_cfg, &s_${idLower}_adc);
    }
    adc_oneshot_chan_cfg_t ch_cfg = {};
    ch_cfg.atten = ADC_ATTEN_DB_12;
    ch_cfg.bitwidth = ADC_BITWIDTH_DEFAULT;
    adc_oneshot_config_channel(s_${idLower}_adc, s_${idLower}_ch, &ch_cfg);
}

float ${id}_ReadVolts(void) {
    int raw = 0;
    if (s_${idLower}_adc) {
        adc_oneshot_read(s_${idLower}_adc, s_${idLower}_ch, &raw);
    }
    return (((float)raw / 4095.0f) * 3.10f) * ${gainVal.toFixed(2)}f;
}
${
  comp.type === 'Comparator'
    ? `
bool ${id}_GetCompare(void) {
    return ${id}_ReadVolts() > ${thrV.toFixed(3)}f;
}
`
    : ''
}`;
      break;
    }

    case 'Control_Reg': {
      const initVal = Number(comp.params.initValue ?? 1);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>

void ${id}_Start(void);
void ${id}_Write(uint8_t value);
uint8_t ${id}_Read(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static volatile uint8_t s_${idLower}_reg = ${initVal}U;

void ${id}_Start(void) {
    s_${idLower}_reg = ${initVal}U;
}

void ${id}_Write(uint8_t value) {
    s_${idLower}_reg = value;
}

uint8_t ${id}_Read(void) {
    return s_${idLower}_reg;
}
`;
      break;
    }

    case 'Status_Reg': {
      const mask = String(comp.params.mask ?? '0x03');
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>

void ${id}_Start(void);
uint8_t ${id}_Read(void);
void ${id}_Latch(uint8_t bits);

#endif
`;
      cppContent = `#include "${idLower}.h"

static volatile uint8_t s_${idLower}_val = 0U;

void ${id}_Start(void) {
    s_${idLower}_val = 0U;
}

uint8_t ${id}_Read(void) {
    return (uint8_t)(s_${idLower}_val & (${mask}));
}

void ${id}_Latch(uint8_t bits) {
    s_${idLower}_val = bits;
}
`;
      break;
    }

    case 'LUT': {
      const hex = String(comp.params.truthTable ?? '0xCA');
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include <stdbool.h>

#define ${id.toUpperCase()}_TRUTH_TABLE (${hex})

void ${id}_Start(void);
uint8_t ${id}_Eval(bool in0, bool in1, bool in2);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    // Combinational LUT initialized with truth table ${hex}
}

uint8_t ${id}_Eval(bool in0, bool in1, bool in2) {
    uint8_t idx = (uint8_t)((in0 ? 1U : 0U) | (in1 ? 2U : 0U) | (in2 ? 4U : 0U));
    return (uint8_t)(((${hex}) >> idx) & 0x01U);
}
`;
      break;
    }

    case 'UART': {
      const rxPin = findConnectedPinGpio(comp.id, 'rx', components, wires) ?? 18;
      const txPin = findConnectedPinGpio(comp.id, 'tx', components, wires) ?? 17;
      const baud = Number(comp.params.baudRate ?? 115200);
      const port = String(comp.params.portNum ?? 'UART_NUM_1');

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/uart.h"

void ${id}_Start(void);
int ${id}_WriteBytes(const uint8_t* data, size_t len);
int ${id}_ReadBytes(uint8_t* buf, size_t max_len, uint32_t timeout_ms);

#endif
`;
      cppContent = `#include "${idLower}.h"

static const uart_port_t s_${idLower}_port = ${port};

void ${id}_Start(void) {
    uart_config_t uart_cfg = {};
    uart_cfg.baud_rate = ${baud};
    uart_cfg.data_bits = UART_DATA_8_BITS;
    uart_cfg.parity    = UART_PARITY_DISABLE;
    uart_cfg.stop_bits = UART_STOP_BITS_1;
    uart_cfg.flow_ctrl = UART_HW_FLOWCTRL_DISABLE;
    uart_cfg.source_clk = UART_SCLK_DEFAULT;
    uart_driver_install(s_${idLower}_port, 1024, 1024, 0, NULL, 0);
    uart_param_config(s_${idLower}_port, &uart_cfg);
    uart_set_pin(s_${idLower}_port, ${txPin}, ${rxPin}, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE);
}

int ${id}_WriteBytes(const uint8_t* data, size_t len) {
    return uart_write_bytes(s_${idLower}_port, (const char*)data, len);
}

int ${id}_ReadBytes(uint8_t* buf, size_t max_len, uint32_t timeout_ms) {
    return uart_read_bytes(s_${idLower}_port, buf, max_len, pdMS_TO_TICKS(timeout_ms));
}
`;
      break;
    }

    case 'SPI_Master': {
      const mosi = findConnectedPinGpio(comp.id, 'mosi', components, wires) ?? 11;
      const miso = findConnectedPinGpio(comp.id, 'miso', components, wires) ?? 13;
      const sclk = findConnectedPinGpio(comp.id, 'sclk', components, wires) ?? 12;
      const cs = findConnectedPinGpio(comp.id, 'ss', components, wires) ?? 10;
      const mhz = Number(comp.params.clockMhz ?? 20);
      const spiMode = parseInt(String(comp.params.mode ?? 'Mode 0').replace('Mode ', ''), 10) || 0;

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/spi_master.h"

void ${id}_Start(void);
esp_err_t ${id}_Transfer(const uint8_t* tx, uint8_t* rx, size_t len);

#endif
`;
      cppContent = `#include "${idLower}.h"

static spi_device_handle_t s_${idLower}_dev = NULL;

void ${id}_Start(void) {
    spi_bus_config_t buscfg = {};
    buscfg.mosi_io_num = ${mosi};
    buscfg.miso_io_num = ${miso};
    buscfg.sclk_io_num = ${sclk};
    buscfg.quadwp_io_num = -1;
    buscfg.quadhd_io_num = -1;
    buscfg.max_transfer_sz = 4096;
    spi_bus_initialize(SPI2_HOST, &buscfg, SPI_DMA_CH_AUTO);

    spi_device_interface_config_t devcfg = {};
    devcfg.mode = ${spiMode};
    devcfg.clock_speed_hz = ${mhz} * 1000 * 1000;
    devcfg.spics_io_num = ${cs};
    devcfg.queue_size = 4;
    spi_bus_add_device(SPI2_HOST, &devcfg, &s_${idLower}_dev);
}

esp_err_t ${id}_Transfer(const uint8_t* tx, uint8_t* rx, size_t len) {
    if (!s_${idLower}_dev) return ESP_ERR_INVALID_STATE;
    spi_transaction_t t = {};
    t.length = len * 8;
    t.tx_buffer = tx;
    t.rx_buffer = rx;
    return spi_device_transmit(s_${idLower}_dev, &t);
}
`;
      break;
    }

    case 'I2C_Master': {
      const sda = findConnectedPinGpio(comp.id, 'sda', components, wires) ?? 8;
      const scl = findConnectedPinGpio(comp.id, 'scl', components, wires) ?? 9;
      const freqStr = String(comp.params.freqKhz ?? '400 kHz');
      const hz = (parseInt(freqStr, 10) || 400) * 1000;
      const pullups = Boolean(comp.params.pullups ?? true);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/i2c.h"

void ${id}_Start(void);
esp_err_t ${id}_WriteReg(uint8_t dev_addr, uint8_t reg, uint8_t val);
esp_err_t ${id}_ReadReg(uint8_t dev_addr, uint8_t reg, uint8_t* out_val);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    i2c_config_t conf = {};
    conf.mode = I2C_MODE_MASTER;
    conf.sda_io_num = ${sda};
    conf.scl_io_num = ${scl};
    conf.sda_pullup_en = ${pullups ? 'GPIO_PULLUP_ENABLE' : 'GPIO_PULLUP_DISABLE'};
    conf.scl_pullup_en = ${pullups ? 'GPIO_PULLUP_ENABLE' : 'GPIO_PULLUP_DISABLE'};
    conf.master.clk_speed = ${hz};
    conf.clk_flags = 0;
    i2c_param_config(I2C_NUM_0, &conf);
    i2c_driver_install(I2C_NUM_0, conf.mode, 0, 0, 0);
}

esp_err_t ${id}_WriteReg(uint8_t dev_addr, uint8_t reg, uint8_t val) {
    uint8_t buf[2] = { reg, val };
    return i2c_master_write_to_device(I2C_NUM_0, dev_addr, buf, 2, pdMS_TO_TICKS(50));
}

esp_err_t ${id}_ReadReg(uint8_t dev_addr, uint8_t reg, uint8_t* out_val) {
    return i2c_master_write_read_device(I2C_NUM_0, dev_addr, &reg, 1, out_val, 1, pdMS_TO_TICKS(50));
}
`;
      break;
    }

    case 'I2S_RX':
    case 'I2S_TX': {
      const isRx = comp.type === 'I2S_RX';
      const sckGpio = findConnectedPinGpio(comp.id, isRx ? 'sck' : 'bclk', components, wires) ?? 6;
      const wsGpio = findConnectedPinGpio(comp.id, 'ws', components, wires) ?? 5;
      const dataGpio = findConnectedPinGpio(comp.id, isRx ? 'sd' : 'tx_out', components, wires) ?? (isRx ? 4 : 16);
      const sr = Number(comp.params.sampleRate ?? 48000);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/i2s_std.h"

void ${id}_Start(void);
esp_err_t ${id}_${isRx ? 'ReadFrame' : 'WriteFrame'}(${isRx ? 'int32_t*' : 'const int32_t*'} buf, size_t samples, size_t* bytes_transferred);

#endif
`;
      cppContent = `#include "${idLower}.h"

static i2s_chan_handle_t s_${idLower}_chan = NULL;

void ${id}_Start(void) {
    i2s_chan_config_t chan_cfg = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
    i2s_new_channel(&chan_cfg, ${isRx ? 'NULL, &s_' + idLower + '_chan' : '&s_' + idLower + '_chan, NULL'});

    i2s_std_config_t std_cfg = {};
    std_cfg.clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(${sr});
    std_cfg.slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO);
    std_cfg.gpio_cfg.mclk = I2S_GPIO_UNUSED;
    std_cfg.gpio_cfg.bclk = (gpio_num_t)${sckGpio};
    std_cfg.gpio_cfg.ws   = (gpio_num_t)${wsGpio};
    std_cfg.gpio_cfg.dout = ${isRx ? 'I2S_GPIO_UNUSED' : `(gpio_num_t)${dataGpio}`};
    std_cfg.gpio_cfg.din  = ${isRx ? `(gpio_num_t)${dataGpio}` : 'I2S_GPIO_UNUSED'};

    i2s_channel_init_std_mode(s_${idLower}_chan, &std_cfg);
    i2s_channel_enable(s_${idLower}_chan);
}

esp_err_t ${id}_${isRx ? 'ReadFrame' : 'WriteFrame'}(${isRx ? 'int32_t*' : 'const int32_t*'} buf, size_t samples, size_t* bytes_transferred) {
    if (!s_${idLower}_chan) return ESP_ERR_INVALID_STATE;
    return ${isRx ? 'i2s_channel_read' : 'i2s_channel_write'}(s_${idLower}_chan, buf, samples * sizeof(int32_t), bytes_transferred, 100);
}
`;
      break;
    }

    case 'GDMA': {
      const bufLen = Number(comp.params.bufferLen ?? 1024);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include <string.h>

#define ${id.toUpperCase()}_BUFFER_LEN ${bufLen}

void ${id}_Start(void);
void ${id}_CopyBlock(const uint32_t* src, size_t count);
const uint32_t* ${id}_GetBuffer(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static uint32_t s_${idLower}_ring[${bufLen}];

void ${id}_Start(void) {
    memset(s_${idLower}_ring, 0, sizeof(s_${idLower}_ring));
}

void ${id}_CopyBlock(const uint32_t* src, size_t count) {
    if (!src) return;
    if (count > ${bufLen}U) count = ${bufLen}U;
    memcpy(s_${idLower}_ring, src, count * sizeof(uint32_t));
}

const uint32_t* ${id}_GetBuffer(void) {
    return s_${idLower}_ring;
}
`;
      break;
    }

    case 'FIR_Filter': {
      const cutoff = Number(comp.params.cutoffHz ?? 1200);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include "esp_dsp.h"

#define ${id.toUpperCase()}_CUTOFF_HZ ${cutoff}

void ${id}_Start(void);
float ${id}_ProcessSample(float input);

#endif
`;
      cppContent = `#include "${idLower}.h"

static float s_${idLower}_coeffs[5] = { 0.0675f, 0.1349f, 0.0675f, -1.1430f, 0.4128f };
static float s_${idLower}_delay[2]  = { 0.0f, 0.0f };

void ${id}_Start(void) {
    dsps_biquad_gen_lpf_f32(s_${idLower}_coeffs, (float)${cutoff} / 48000.0f, 0.707f);
    s_${idLower}_delay[0] = 0.0f;
    s_${idLower}_delay[1] = 0.0f;
}

float ${id}_ProcessSample(float input) {
    float output = input;
    dsps_biquad_f32(&input, &output, 1, s_${idLower}_coeffs, s_${idLower}_delay);
    return output;
}
`;
      break;
    }

    case 'FFT_Accel': {
      const pts = Number(comp.params.points ?? 1024);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "esp_dsp.h"

#define ${id.toUpperCase()}_POINTS ${pts}

void ${id}_Start(void);
void ${id}_ComputeSpectrum(float* iq_interleaved);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    dsps_fft2r_init_fc32(NULL, ${pts});
}

void ${id}_ComputeSpectrum(float* iq_interleaved) {
    if (!iq_interleaved) return;
    dsps_fft2r_fc32(iq_interleaved, ${pts});
    dsps_bit_rev_fc32(iq_interleaved, ${pts});
}
`;
      break;
    }

    case 'PID_Ctrl': {
      const kp = Number(comp.params.kp ?? 1.2);
      const ki = Number(comp.params.ki ?? 0.35);
      const kd = Number(comp.params.kd ?? 0.05);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include "esp_dsp.h"

void ${id}_Start(void);
float ${id}_Step(float setpoint, float feedback, float dt_sec);

#endif
`;
      cppContent = `#include "${idLower}.h"

static float s_${idLower}_integral = 0.0f;
static float s_${idLower}_prev_err = 0.0f;

void ${id}_Start(void) {
    s_${idLower}_integral = 0.0f;
    s_${idLower}_prev_err = 0.0f;
}

float ${id}_Step(float setpoint, float feedback, float dt_sec) {
    float err = setpoint - feedback;
    if (dt_sec <= 0.0f) dt_sec = 0.001f;
    s_${idLower}_integral += err * dt_sec;
    float deriv = (err - s_${idLower}_prev_err) / dt_sec;
    s_${idLower}_prev_err = err;
    return (${kp.toFixed(4)}f * err) + (${ki.toFixed(4)}f * s_${idLower}_integral) + (${kd.toFixed(4)}f * deriv);
}
`;
      break;
    }

    case 'Clock': {
      const freqHz = parseFreqHz(String(comp.params.freqLabel ?? '10 kHz'));
      const halfPeriodUs = Math.max(1, Math.round(500_000 / freqHz));
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/gptimer.h"

#define ${id.toUpperCase()}_FREQ_HZ ${freqHz}

void ${id}_Start(void);
uint64_t ${id}_GetTicks(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static gptimer_handle_t s_${idLower}_timer = NULL;

void ${id}_Start(void) {
    gptimer_config_t timer_cfg = {};
    timer_cfg.clk_src = GPTIMER_CLK_SRC_DEFAULT;
    timer_cfg.direction = GPTIMER_COUNT_UP;
    timer_cfg.resolution_hz = 1000000;
    gptimer_new_timer(&timer_cfg, &s_${idLower}_timer);

    gptimer_alarm_config_t alarm_cfg = {};
    alarm_cfg.alarm_count = ${halfPeriodUs};
    alarm_cfg.reload_count = 0;
    alarm_cfg.flags.auto_reload_on_alarm = true;
    gptimer_set_alarm_action(s_${idLower}_timer, &alarm_cfg);

    gptimer_enable(s_${idLower}_timer);
    gptimer_start(s_${idLower}_timer);
}

uint64_t ${id}_GetTicks(void) {
    uint64_t count = 0;
    if (s_${idLower}_timer) {
        gptimer_get_raw_count(s_${idLower}_timer, &count);
    }
    return count;
}
`;
      break;
    }

    case 'RMT_TX': {
      const outPin =
        findConnectedPinGpio(comp.id, 'tx_out', components, wires) ?? 48;
      const resHz = Number(comp.params.resolutionHz ?? 10000000);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/rmt_tx.h"

void ${id}_Start(void);
void ${id}_SendPulse(uint16_t duration0, uint16_t duration1);

#endif
`;
      cppContent = `#include "${idLower}.h"

static rmt_channel_handle_t s_${idLower}_chan = NULL;
static rmt_encoder_handle_t s_${idLower}_enc = NULL;

void ${id}_Start(void) {
    rmt_tx_channel_config_t tx_cfg = {};
    tx_cfg.gpio_num = (gpio_num_t)${outPin};
    tx_cfg.clk_src = RMT_CLK_SRC_DEFAULT;
    tx_cfg.resolution_hz = ${resHz};
    tx_cfg.mem_block_symbols = 64;
    tx_cfg.trans_queue_depth = 4;
    rmt_new_tx_channel(&tx_cfg, &s_${idLower}_chan);

    rmt_copy_encoder_config_t enc_cfg = {};
    rmt_new_copy_encoder(&enc_cfg, &s_${idLower}_enc);
    rmt_enable(s_${idLower}_chan);
}

void ${id}_SendPulse(uint16_t duration0, uint16_t duration1) {
    if (!s_${idLower}_chan || !s_${idLower}_enc) return;
    rmt_symbol_word_t sym = {};
    sym.duration0 = duration0;
    sym.level0 = 1;
    sym.duration1 = duration1;
    sym.level1 = 0;
    rmt_transmit_config_t tcfg = {};
    tcfg.loop_count = 0;
    rmt_transmit(s_${idLower}_chan, s_${idLower}_enc, &sym, sizeof(sym), &tcfg);
}
`;
      break;
    }

    case 'CapSense': {
      const t0 = findConnectedPinGpio(comp.id, 'sns0', components, wires) ?? 4;
      const thrPct = Number(comp.params.thresholdPct ?? 12);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include <stdbool.h>
${mcuId === 'esp32-c6' ? '// CapSense unsupported on ESP32-C6' : '#include "driver/touch_pad.h"'}

void ${id}_Start(void);
uint32_t ${id}_ReadRaw(void);
bool ${id}_IsTouched(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static uint32_t s_${idLower}_baseline = 32000U;

void ${id}_Start(void) {
${
  mcuId === 'esp32-c6'
    ? '    (void)s_' + idLower + '_baseline;'
    : `    touch_pad_init();
    touch_pad_config((touch_pad_t)${t0});
    touch_pad_set_fsm_mode(TOUCH_FSM_MODE_TIMER);
    touch_pad_fsm_start();`
}
}

uint32_t ${id}_ReadRaw(void) {
    uint32_t val = s_${idLower}_baseline;
${mcuId === 'esp32-c6' ? '' : `    touch_pad_read_raw_data((touch_pad_t)${t0}, &val);`}
    return val;
}

bool ${id}_IsTouched(void) {
    uint32_t raw = ${id}_ReadRaw();
    return raw > (s_${idLower}_baseline + (s_${idLower}_baseline * ${thrPct}U) / 100U);
}
`;
      break;
    }

    case 'Char_LCD': {
      const rs = findConnectedPinGpio(comp.id, 'rs', components, wires) ?? 12;
      const en = findConnectedPinGpio(comp.id, 'e', components, wires) ?? 13;
      const d4 = findConnectedPinGpio(comp.id, 'db4', components, wires) ?? 14;
      const d5 = findConnectedPinGpio(comp.id, 'db5', components, wires) ?? 15;
      const d6 = findConnectedPinGpio(comp.id, 'db6', components, wires) ?? 16;
      const d7 = findConnectedPinGpio(comp.id, 'db7', components, wires) ?? 17;

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include "driver/gpio.h"

void ${id}_Start(void);
void ${id}_Clear(void);
void ${id}_Position(uint8_t row, uint8_t col);
void ${id}_PrintString(const char* str);

#endif
`;
      cppContent = `#include "${idLower}.h"
#include "rom/ets_sys.h"

static void ${idLower}_pulse_en(void) {
    gpio_set_level((gpio_num_t)${en}, 1);
    ets_delay_us(2);
    gpio_set_level((gpio_num_t)${en}, 0);
    ets_delay_us(50);
}

static void ${idLower}_write4(uint8_t nibble) {
    gpio_set_level((gpio_num_t)${d4}, (nibble >> 0) & 1);
    gpio_set_level((gpio_num_t)${d5}, (nibble >> 1) & 1);
    gpio_set_level((gpio_num_t)${d6}, (nibble >> 2) & 1);
    gpio_set_level((gpio_num_t)${d7}, (nibble >> 3) & 1);
    ${idLower}_pulse_en();
}

static void ${idLower}_send(uint8_t val, int is_data) {
    gpio_set_level((gpio_num_t)${rs}, is_data ? 1 : 0);
    ${idLower}_write4((uint8_t)(val >> 4));
    ${idLower}_write4((uint8_t)(val & 0x0F));
}

void ${id}_Start(void) {
    const int pins[6] = { ${rs}, ${en}, ${d4}, ${d5}, ${d6}, ${d7} };
    for (int i = 0; i < 6; ++i) {
        gpio_set_direction((gpio_num_t)pins[i], GPIO_MODE_OUTPUT);
        gpio_set_level((gpio_num_t)pins[i], 0);
    }
    ets_delay_us(15000);
    ${idLower}_write4(0x03); ets_delay_us(4500);
    ${idLower}_write4(0x03); ets_delay_us(150);
    ${idLower}_write4(0x02);
    ${idLower}_send(0x28, 0);
    ${idLower}_send(0x0C, 0);
    ${id}_Clear();
}

void ${id}_Clear(void) {
    ${idLower}_send(0x01, 0);
    ets_delay_us(2000);
}

void ${id}_Position(uint8_t row, uint8_t col) {
    uint8_t addr = (uint8_t)((row == 0 ? 0x00 : 0x40) + col);
    ${idLower}_send((uint8_t)(0x80 | addr), 0);
}

void ${id}_PrintString(const char* str) {
    while (str && *str) {
        ${idLower}_send((uint8_t)(*str++), 1);
    }
}
`;
      break;
    }

    case 'Thermistor': {
      const rRef = Number(comp.params.rRef ?? 10000);
      const beta = Number(comp.params.beta ?? 3950);
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>

void ${id}_Start(void);
float ${id}_GetTempC(float v_therm, float v_supply);

#endif
`;
      cppContent = `#include "${idLower}.h"
#include <math.h>

void ${id}_Start(void) {
    // Steinhart-Hart Beta=${beta}K, Rref=${rRef} Ohm
}

float ${id}_GetTempC(float v_therm, float v_supply) {
    if (v_therm <= 0.001f || v_supply <= v_therm) return -273.15f;
    float r_ntc = ${rRef}.0f * (v_therm / (v_supply - v_therm));
    float inv_t = (1.0f / 298.15f) + (1.0f / ${beta}.0f) * logf(r_ntc / ${rRef}.0f);
    return (1.0f / inv_t) - 273.15f;
}
`;
      break;
    }

    case 'ULP_Wakeup': {
      const wakePin = findConnectedPinGpio(comp.id, 'ext_wake', components, wires) ?? 0;
      const timerSec = Number(comp.params.timerSec ?? 60);
      const activeHigh = String(comp.params.wakeLevel ?? '').includes('High');

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>
#include "esp_sleep.h"

void ${id}_Start(void);
void ${id}_EnterDeepSleep(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    esp_sleep_enable_ext0_wakeup((gpio_num_t)${wakePin}, ${activeHigh ? 1 : 0});
    ${timerSec > 0 ? `esp_sleep_enable_timer_wakeup((uint64_t)${timerSec}ULL * 1000000ULL);` : ''}
}

void ${id}_EnterDeepSleep(void) {
    esp_deep_sleep_start();
}
`;
      break;
    }

    case 'DAC': {
      const outGpio =
        findConnectedPinGpio(comp.id, 'vout', components, wires) ??
        (mcuId === 'esp32' ? 25 : 17);
      const ch = String(comp.params.channel ?? 'DAC_CHAN_0');
      const initV = Number(comp.params.initVolts ?? 1.65);
      const isNativeDac = mcuId === 'esp32';

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
${isNativeDac ? '#include "driver/dac_oneshot.h"' : '#include "driver/ledc.h"'}

#define ${id.toUpperCase()}_GPIO ${outGpio}

void ${id}_Start(void);
void ${id}_WriteVolts(float volts);
void ${id}_WriteRaw8(uint8_t val);

#endif
`;
      cppContent = isNativeDac
        ? `#include "${idLower}.h"

static dac_oneshot_handle_t s_${idLower}_handle = NULL;

void ${id}_Start(void) {
    dac_oneshot_config_t cfg = {};
    cfg.chan_id = ${ch};
    dac_oneshot_new_channel(&cfg, &s_${idLower}_handle);
    ${id}_WriteVolts(${initV.toFixed(2)}f);
}

void ${id}_WriteRaw8(uint8_t val) {
    if (s_${idLower}_handle) {
        dac_oneshot_output_voltage(s_${idLower}_handle, val);
    }
}

void ${id}_WriteVolts(float volts) {
    if (volts < 0.0f) volts = 0.0f;
    if (volts > 3.3f) volts = 3.3f;
    uint8_t raw = (uint8_t)((volts / 3.3f) * 255.0f);
    ${id}_WriteRaw8(raw);
}
`
        : `#include "${idLower}.h"

void ${id}_Start(void) {
    ledc_timer_config_t tcfg = {};
    tcfg.speed_mode = LEDC_LOW_SPEED_MODE;
    tcfg.duty_resolution = (ledc_timer_bit_t)8;
    tcfg.timer_num = LEDC_TIMER_0;
    tcfg.freq_hz = 100000;
    tcfg.clk_cfg = LEDC_AUTO_CLK;
    ledc_timer_config(&tcfg);

    ledc_channel_config_t ccfg = {};
    ccfg.gpio_num = ${outGpio};
    ccfg.speed_mode = LEDC_LOW_SPEED_MODE;
    ccfg.channel = LEDC_CHANNEL_2;
    ccfg.intr_type = LEDC_INTR_DISABLE;
    ccfg.timer_sel = LEDC_TIMER_0;
    ccfg.duty = (uint32_t)((${initV.toFixed(2)}f / 3.3f) * 255.0f);
    ccfg.hpoint = 0;
    ledc_channel_config(&ccfg);
}

void ${id}_WriteRaw8(uint8_t val) {
    ledc_set_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_2, val);
    ledc_update_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_2);
}

void ${id}_WriteVolts(float volts) {
    if (volts < 0.0f) volts = 0.0f;
    if (volts > 3.3f) volts = 3.3f;
    uint8_t raw = (uint8_t)((volts / 3.3f) * 255.0f);
    ${id}_WriteRaw8(raw);
}
`;
      break;
    }

    case 'Sample_Hold': {
      const inGpio = findConnectedPinGpio(comp.id, 'vin', components, wires) ?? 1;
      const chIdx = Math.max(0, Math.min(9, inGpio - 1));
      const avg = Math.max(1, Number(comp.params.avgSamples ?? 8));

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "esp_adc/adc_oneshot.h"

void ${id}_Start(void);
float ${id}_SampleNow(void);
float ${id}_ReadHoldVolts(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static adc_oneshot_unit_handle_t s_${idLower}_adc = NULL;
static const adc_channel_t s_${idLower}_ch = (adc_channel_t)${chIdx};
static float s_${idLower}_held = 0.0f;

void ${id}_Start(void) {
    adc_oneshot_unit_init_cfg_t init_cfg = {};
    init_cfg.unit_id = ADC_UNIT_1;
    init_cfg.ulp_mode = ADC_ULP_MODE_DISABLE;
    if (!s_${idLower}_adc) {
        adc_oneshot_new_unit(&init_cfg, &s_${idLower}_adc);
    }
    adc_oneshot_chan_cfg_t ch_cfg = {};
    ch_cfg.atten = ADC_ATTEN_DB_12;
    ch_cfg.bitwidth = ADC_BITWIDTH_DEFAULT;
    adc_oneshot_config_channel(s_${idLower}_adc, s_${idLower}_ch, &ch_cfg);
}

float ${id}_SampleNow(void) {
    if (!s_${idLower}_adc) return s_${idLower}_held;
    int32_t acc = 0;
    for (int i = 0; i < ${avg}; ++i) {
        int raw = 0;
        adc_oneshot_read(s_${idLower}_adc, s_${idLower}_ch, &raw);
        acc += raw;
    }
    float avg_raw = (float)acc / (float)${avg};
    s_${idLower}_held = (avg_raw / 4095.0f) * 3.10f;
    return s_${idLower}_held;
}

float ${id}_ReadHoldVolts(void) {
    return s_${idLower}_held;
}
`;
      break;
    }

    case 'Watchdog': {
      const timeoutMs = Number(comp.params.timeoutMs ?? 5000);
      const panic = Boolean(comp.params.triggerPanic ?? true);

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include "esp_task_wdt.h"

void ${id}_Start(void);
void ${id}_Feed(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    esp_task_wdt_config_t cfg = {};
    cfg.timeout_ms = ${timeoutMs};
    cfg.idle_core_mask = 0;
    cfg.trigger_panic = ${panic ? 'true' : 'false'};
    esp_task_wdt_init(&cfg);
    esp_task_wdt_add(NULL);
}

void ${id}_Feed(void) {
    esp_task_wdt_reset();
}
`;
      break;
    }

    case 'Pulse_Gen': {
      const pulseUs = Number(comp.params.pulseUs ?? 5000);
      const periodic = Boolean(comp.params.periodic ?? false);
      const outGpio = findConnectedPinGpio(comp.id, 'pulse', components, wires) ?? -1;

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include "esp_timer.h"
#include "driver/gpio.h"

void ${id}_Start(void);
void ${id}_Trigger(void);
bool ${id}_IsActive(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

static esp_timer_handle_t s_${idLower}_timer = NULL;
static volatile bool s_${idLower}_active = false;

static void ${idLower}_cb(void* arg) {
    (void)arg;
    s_${idLower}_active = false;
${outGpio >= 0 ? `    gpio_set_level((gpio_num_t)${outGpio}, 0);` : ''}
}

void ${id}_Start(void) {
    esp_timer_create_args_t args = {};
    args.callback = &${idLower}_cb;
    args.name = "${idLower}";
    esp_timer_create(&args, &s_${idLower}_timer);
}

void ${id}_Trigger(void) {
    if (!s_${idLower}_timer) return;
    s_${idLower}_active = true;
${outGpio >= 0 ? `    gpio_set_level((gpio_num_t)${outGpio}, 1);` : ''}
    ${periodic ? `esp_timer_start_periodic(s_${idLower}_timer, ${pulseUs});` : `esp_timer_start_once(s_${idLower}_timer, ${pulseUs});`}
}

bool ${id}_IsActive(void) {
    return s_${idLower}_active;
}
`;
      break;
    }

    case 'CAN_TWAI': {
      const txPin = findConnectedPinGpio(comp.id, 'tx', components, wires) ?? 4;
      const rxPin = findConnectedPinGpio(comp.id, 'rx', components, wires) ?? 5;
      const bitrate = String(comp.params.bitrate ?? '500 kbps');
      const timingMacro = bitrate.includes('125')
        ? 'TWAI_TIMING_CONFIG_125KBITS()'
        : bitrate.includes('250')
        ? 'TWAI_TIMING_CONFIG_250KBITS()'
        : bitrate.includes('1 Mbps')
        ? 'TWAI_TIMING_CONFIG_1MBITS()'
        : 'TWAI_TIMING_CONFIG_500KBITS()';
      const modeStr = String(comp.params.mode ?? 'Normal');
      const modeMacro =
        modeStr === 'No-Ack'
          ? 'TWAI_MODE_NO_ACK'
          : modeStr === 'Listen-Only'
          ? 'TWAI_MODE_LISTEN_ONLY'
          : 'TWAI_MODE_NORMAL';

      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stddef.h>
#include <stdint.h>
#include "driver/twai.h"

void ${id}_Start(void);
esp_err_t ${id}_SendFrame(uint32_t std_id, const uint8_t* data, uint8_t dlc);
esp_err_t ${id}_ReceiveFrame(twai_message_t* msg, uint32_t timeout_ms);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
    twai_general_config_t g_config = TWAI_GENERAL_CONFIG_DEFAULT((gpio_num_t)${txPin}, (gpio_num_t)${rxPin}, ${modeMacro});
    twai_timing_config_t t_config = ${timingMacro};
    twai_filter_config_t f_config = TWAI_FILTER_CONFIG_ACCEPT_ALL();
    if (twai_driver_install(&g_config, &t_config, &f_config) == ESP_OK) {
        twai_start();
    }
}

esp_err_t ${id}_SendFrame(uint32_t std_id, const uint8_t* data, uint8_t dlc) {
    twai_message_t msg = {};
    msg.identifier = std_id;
    msg.data_length_code = dlc > 8U ? 8U : dlc;
    for (uint8_t i = 0; i < msg.data_length_code && data; ++i) {
        msg.data[i] = data[i];
    }
    return twai_transmit(&msg, pdMS_TO_TICKS(50));
}

esp_err_t ${id}_ReceiveFrame(twai_message_t* msg, uint32_t timeout_ms) {
    return twai_receive(msg, pdMS_TO_TICKS(timeout_ms));
}
`;
      break;
    }

    default: {
      hContent = `#pragma once
#ifndef ${guard}
#define ${guard}

#include <stdint.h>

void ${id}_Start(void);

#endif
`;
      cppContent = `#include "${idLower}.h"

void ${id}_Start(void) {
}
`;
      break;
    }
  }

  return [
    { path: `src/generated/${idLower}.h`, language: 'h', content: hContent },
    { path: `src/generated/${idLower}.cpp`, language: 'cpp', content: cppContent },
  ];
}

export function generatePlatformIoProject(
  projectName: string,
  mcuId: McuId,
  components: SchematicComponent[],
  wires: SchematicWire[],
  existingUserLoopBody?: string,
  backend: BuildBackendId = 'gpp-sdk'
): GeneratedFile[] {
  const target = MCU_TARGETS[mcuId];
  const files: GeneratedFile[] = [];

  const usesEspDsp = components.some((c) =>
    ['FIR_Filter', 'FFT_Accel', 'PID_Ctrl'].includes(c.type)
  );

  // 1. Project build configuration matching selected backend (written after module list is built)
  if (backend !== 'espidf-cmake') {
    const usbCdcFlag =
      mcuId === 'esp32-s3' || mcuId === 'esp32-c6'
        ? '\nbuild_flags =\n    -DARDUINO_USB_CDC_ON_BOOT=1\n    -I include/generated\n    -I src/generated'
        : '\nbuild_flags =\n    -I include/generated\n    -I src/generated';

    const dspDep = usesEspDsp
      ? '\nlib_deps =\n    espressif/esp-dsp@^1.4.0'
      : '';

    const pioIni = `; Embedded Creator Studio - Generated PlatformIO Configuration
; Project: ${projectName} | Target: ${target.label}

[env:${mcuId}]
platform = ${target.pioPlatform}
board = ${target.pioBoard}
framework = arduino
monitor_speed = 115200${usbCdcFlag}${dspDep}
`;
    files.push({ path: 'platformio.ini', language: 'ini', content: pioIni });
  }

  // 2. include/generated/cy_pins.h
  const pinComps = components
    .filter((c) => c.type === 'Pin' && c.gpio !== undefined)
    .sort((a, b) => (a.gpio ?? 0) - (b.gpio ?? 0));

  const extraPinDefs: string[] = [];
  for (const c of components) {
    if (c.type !== 'Pin' && c.gpio !== undefined) {
      const macro = sanitizeIdent(c.instanceName).toUpperCase();
      extraPinDefs.push(
        `#define CY_PIN_${macro}          ${c.gpio}\n#define CY_PIN_${macro}_GPIO_NUM ((gpio_num_t)${c.gpio}) /* ${c.type} direct GPIO */`
      );
    }
    if (c.pinMap) {
      for (const [portKey, gVal] of Object.entries(c.pinMap)) {
        if (gVal === undefined) continue;
        const macro = sanitizeIdent(`${c.instanceName}_${portKey}`).toUpperCase();
        extraPinDefs.push(
          `#define CY_PIN_${macro}          ${gVal}\n#define CY_PIN_${macro}_GPIO_NUM ((gpio_num_t)${gVal}) /* ${c.instanceName}.${portKey} */`
        );
      }
    }
  }

  const pinDefines = [
    ...pinComps.map((p) => {
      const macro = sanitizeIdent(p.instanceName).toUpperCase();
      return `#define CY_PIN_${macro}          ${p.gpio}
#define CY_PIN_${macro}_GPIO_NUM ((gpio_num_t)${p.gpio}) /* ${p.params.direction ?? 'Output'} */`;
    }),
    ...extraPinDefs,
  ].join('\n');

  const cyPinsH = `#pragma once
#ifndef CY_PINS_H
#define CY_PINS_H

#include "driver/gpio.h"

/* Physical GPIO Pin Definitions from TopDesign.cysch */
${pinDefines || '// No physical pins assigned yet'}

#endif
`;

  files.push({
    path: 'include/generated/cy_pins.h',
    language: 'h',
    content: cyPinsH,
  });

  // 3. Per-component headers & sources
  const generatedModules: { id: string; lower: string; comp: SchematicComponent }[] = [];
  for (const comp of components) {
    const compFiles = generateComponentFiles(comp, components, wires, mcuId);
    if (compFiles.length > 0) {
      files.push(...compFiles);
      const id = sanitizeIdent(comp.instanceName);
      generatedModules.push({ id, lower: id.toLowerCase(), comp });
    }
  }

  if (backend === 'espidf-cmake') {
    const rootCmake = `# Embedded Creator Studio - Generated ESP-IDF Root CMakeLists.txt
cmake_minimum_required(VERSION 3.16)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(${sanitizeIdent(projectName)})
`;
    const genSrcs = generatedModules.map((m) => `"generated/${m.lower}.cpp"`).join(' ');
    const mainCmake = `idf_component_register(
    SRCS "main.cpp" "generated/cy_topdesign.cpp" ${genSrcs}
    INCLUDE_DIRS "." "../include/generated" "generated"
)
`;
    const sdkconfig = `# Target Silicon Configuration
CONFIG_IDF_TARGET="${target.idfTarget}"
CONFIG_ESP_DEFAULT_CPU_FREQ_MHZ_${target.cpuFreqMhz}=y
${usesEspDsp ? 'CONFIG_DSP_OPTIMIZED=y\n' : ''}`;

    files.unshift(
      { path: 'CMakeLists.txt', language: 'cmake', content: rootCmake },
      { path: 'src/CMakeLists.txt', language: 'cmake', content: mainCmake },
      { path: 'sdkconfig.defaults', language: 'ini', content: sdkconfig }
    );
  }

  // 4. include/generated/cy_topdesign.h & src/generated/cy_topdesign.cpp
  const cyTopDesignH = `#pragma once
#ifndef CY_TOPDESIGN_H
#define CY_TOPDESIGN_H

#include <Arduino.h>
#include "cy_pins.h"
${generatedModules.map((m) => `#include "../../src/generated/${m.lower}.h"`).join('\n')}

#define CyGlobalIntEnable sei()

void TopDesign_Start(void);
void TopDesign_Update(void);

#endif
`;

  const pinInitLines = pinComps
    .map((p) => {
      const dir = String(p.params.direction ?? 'Output');
      const macro = `CY_PIN_${sanitizeIdent(p.instanceName).toUpperCase()}`;
      if (dir === 'Output') {
        return `    gpio_set_direction((gpio_num_t)${macro}, GPIO_MODE_OUTPUT);`;
      }
      if (dir === 'Input') {
        return `    gpio_set_direction((gpio_num_t)${macro}, GPIO_MODE_INPUT);`;
      }
      if (dir === 'Bidirectional') {
        return `    gpio_set_direction((gpio_num_t)${macro}, GPIO_MODE_INPUT_OUTPUT);`;
      }
      return `    gpio_set_direction((gpio_num_t)${macro}, GPIO_MODE_DISABLE); /* Analog pad */`;
    })
    .join('\n');

  const startCalls = generatedModules
    .map((m) => `    ${m.id}_Start();`)
    .join('\n');

  // Compile real netlist signal-flow glue for logic gates, DFF, LUT, Control_Reg & Status_Reg
  const logicSteps: string[] = [];
  const ctrlRegs = components.filter((c) => c.type === 'Control_Reg');
  const statusRegs = components.filter((c) => c.type === 'Status_Reg');
  const gates = components.filter((c) =>
    [
      'AND',
      'OR',
      'XOR',
      'NOT',
      'NAND',
      'NOR',
      'XNOR',
      'BUF',
      'Schmitt_Trigger',
      'DFF',
      'SR_Latch',
      'Demux',
      'LUT',
    ].includes(c.type)
  );

  const resolveDigitalInputExpr = (
    src: { comp: SchematicComponent; portId: string } | null
  ): string => {
    if (!src) return '0U';
    const sid = sanitizeIdent(src.comp.instanceName);
    if (src.comp.type === 'Pin' && src.comp.gpio !== undefined) {
      return `((uint8_t)(gpio_get_level((gpio_num_t)CY_PIN_${sid.toUpperCase()}) & 1U))`;
    }
    if (src.comp.type === 'Control_Reg') {
      const bitIdx = src.portId === 'control_2' ? 2 : src.portId === 'control_1' ? 1 : 0;
      return `((${sid}_Read() >> ${bitIdx}) & 1U)`;
    }
    if (src.comp.type === 'Clock') {
      return `((uint8_t)(${sid}_GetTicks() & 1U))`;
    }
    if (src.comp.type === 'CapSense') {
      return `(${sid}_IsTouched() ? 1U : 0U)`;
    }
    if (src.comp.type === 'Comparator') {
      return `(${sid}_GetCompare() ? 1U : 0U)`;
    }
    if (src.comp.type === 'PWM') {
      return `(${sid}_ReadCompare() > 0U ? 1U : 0U)`;
    }
    if (src.comp.type === 'Pulse_Gen') {
      return `(${sid}_IsActive() ? 1U : 0U)`;
    }
    if (
      ['AND', 'OR', 'XOR', 'NOT', 'NAND', 'NOR', 'XNOR', 'BUF', 'Schmitt_Trigger', 'LUT'].includes(
        src.comp.type
      )
    ) {
      return `net_${sid}`;
    }
    return '1U';
  };

  for (const g of gates) {
    const gid = sanitizeIdent(g.instanceName);
    if (g.type === 'NOT' || g.type === 'BUF' || g.type === 'Schmitt_Trigger') {
      const srcA = findUpstreamSource(g.id, 'a', wires, components);
      const exprA = resolveDigitalInputExpr(srcA);
      const outExpr = g.type === 'NOT' ? `(${exprA}) ? 0U : 1U` : `(${exprA}) ? 1U : 0U`;
      logicSteps.push(`    uint8_t net_${gid} = ${outExpr}; (void)net_${gid};`);
    } else if (['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'].includes(g.type)) {
      const baseOp =
        g.type === 'AND' || g.type === 'NAND'
          ? '&'
          : g.type === 'OR' || g.type === 'NOR'
          ? '|'
          : '^';
      const isInv = g.type === 'NAND' || g.type === 'NOR' || g.type === 'XNOR';
      const srcA = findUpstreamSource(g.id, 'a', wires, components);
      const srcB = findUpstreamSource(g.id, 'b', wires, components);
      const exprA = resolveDigitalInputExpr(srcA);
      const exprB = resolveDigitalInputExpr(srcB);
      const rawExpr = `(${exprA} ${baseOp} ${exprB}) & 1U`;
      logicSteps.push(
        `    uint8_t net_${gid} = (uint8_t)(${isInv ? `(${rawExpr}) ^ 1U` : rawExpr}); (void)net_${gid};`
      );
    } else if (g.type === 'SR_Latch') {
      const initQ = Number(g.params.initQ ?? 0);
      const srcS = findUpstreamSource(g.id, 's', wires, components);
      const srcR = findUpstreamSource(g.id, 'r', wires, components);
      logicSteps.push(`    static uint8_t lat_${gid} = ${initQ}U;`);
      if (srcS) logicSteps.push(`    if (${resolveDigitalInputExpr(srcS)}) lat_${gid} = 1U;`);
      if (srcR) logicSteps.push(`    if (${resolveDigitalInputExpr(srcR)}) lat_${gid} = 0U;`);
      logicSteps.push(`    uint8_t net_${gid} = lat_${gid}; (void)net_${gid};`);
    } else if (g.type === 'Demux') {
      const sel = Number(g.params.defaultSel ?? 0);
      logicSteps.push(`    uint8_t demux_${gid}_ch = ${sel}U; (void)demux_${gid}_ch;`);
    } else if (g.type === 'LUT') {
      const src0 = findUpstreamSource(g.id, 'in0', wires, components);
      const src1 = findUpstreamSource(g.id, 'in1', wires, components);
      const e0 = src0 ? `(${resolveDigitalInputExpr(src0)} != 0U)` : 'false';
      const e1 = src1 ? `(${resolveDigitalInputExpr(src1)} != 0U)` : 'false';
      logicSteps.push(`    uint8_t net_${gid} = ${gid}_Eval(${e0}, ${e1}, false); (void)net_${gid};`);
    }
  }

  // Drive physical Output Pins wired from combinational/sequential logic nets
  for (const outPin of pinComps) {
    const dir = String(outPin.params.direction ?? 'Output');
    if (dir !== 'Output' && dir !== 'Bidirectional') continue;
    const src =
      findUpstreamSource(outPin.id, 'sig', wires, components) ??
      findUpstreamSource(outPin.id, 'sig_r', wires, components);
    if (
      src &&
      ['AND', 'OR', 'XOR', 'NOT', 'NAND', 'NOR', 'XNOR', 'BUF', 'Schmitt_Trigger', 'SR_Latch', 'LUT', 'Control_Reg'].includes(
        src.comp.type
      )
    ) {
      const outMacro = `CY_PIN_${sanitizeIdent(outPin.instanceName).toUpperCase()}`;
      logicSteps.push(
        `    gpio_set_level((gpio_num_t)${outMacro}, (uint32_t)${resolveDigitalInputExpr(src)});`
      );
    }
  }

  for (const st of statusRegs) {
    const sid = sanitizeIdent(st.instanceName);
    const s0 = findUpstreamSource(st.id, 'status_0', wires, components);
    const bit0Expr = s0
      ? s0.comp.type === 'LUT'
        ? `net_${sanitizeIdent(s0.comp.instanceName)}`
        : s0.comp.type === 'PWM'
        ? `(${sanitizeIdent(s0.comp.instanceName)}_ReadCompare() > 0U ? 1U : 0U)`
        : resolveDigitalInputExpr(s0)
      : '0U';
    logicSteps.push(`    ${sid}_Latch((uint8_t)(${bit0Expr}));`);
  }

  // Feed any active Watchdog block every TopDesign_Update() cycle
  for (const wdt of components.filter((c) => c.type === 'Watchdog')) {
    logicSteps.push(`    ${sanitizeIdent(wdt.instanceName)}_Feed();`);
  }

  if (logicSteps.length === 0 && ctrlRegs.length > 0) {
    logicSteps.push(`    (void)${sanitizeIdent(ctrlRegs[0].instanceName)}_Read();`);
  }

  const cyTopDesignCpp = `#include "cy_topdesign.h"
#include "rom/gpio.h"

void TopDesign_Start(void) {
    /* 1. Configure physical GPIO pads */
${pinInitLines || '    /* No GPIO pads */'}

    /* 2. Initialize generated peripheral blocks */
${startCalls || '    /* No active peripheral blocks */'}
}

void TopDesign_Update(void) {
    /* Compiled netlist glue across ${wires.length} schematic wire(s) */
${logicSteps.join('\n') || '    /* Pure hardware peripheral pipeline */'}
}
`;

  files.push({
    path: 'include/generated/cy_topdesign.h',
    language: 'h',
    content: cyTopDesignH,
  });

  files.push({
    path: 'src/generated/cy_topdesign.cpp',
    language: 'cpp',
    content: cyTopDesignCpp,
  });

  // 5. src/main.cpp
  const hasPwm = generatedModules.find((m) => m.comp.type === 'PWM');
  const hasDac = generatedModules.find((m) => m.comp.type === 'DAC');
  const hasAdc = generatedModules.find(
    (m) => m.comp.type === 'ADC_DelSig' || m.comp.type === 'ADC_SAR'
  );
  const hasFilter = generatedModules.find((m) => m.comp.type === 'FIR_Filter');
  const hasPid = generatedModules.find((m) => m.comp.type === 'PID_Ctrl');
  const hasLcd = generatedModules.find((m) => m.comp.type === 'Char_LCD');
  const hasTherm = generatedModules.find((m) => m.comp.type === 'Thermistor');

  const signalVar = hasAdc ? 'volts' : '1.65f';
  const filteredExpr = hasFilter ? `${hasFilter.id}_ProcessSample(${signalVar})` : signalVar;

  const defaultLoop =
    existingUserLoopBody ??
    `    TopDesign_Update();
${hasAdc ? `    float volts = ${hasAdc.id}_ReadVolts();\n` : ''}${
      hasFilter ? `    float filtered = ${filteredExpr};\n` : ''
    }${
      hasPid
        ? `    float pid_out = ${hasPid.id}_Step(1.65f, ${hasFilter ? 'filtered' : signalVar}, 0.02f);\n    (void)pid_out;\n`
        : ''
    }${
      hasPwm && (hasAdc || hasFilter)
        ? `    ${hasPwm.id}_WriteDutyPercent((${hasFilter ? 'filtered' : 'volts'} / 3.3f) * 100.0f);\n`
        : hasPwm
        ? `    ${hasPwm.id}_WriteDutyPercent(50.0f);\n`
        : ''
    }${
      hasDac
        ? `    ${hasDac.id}_WriteVolts(${hasFilter ? 'filtered' : hasAdc ? 'volts' : '1.65f'});\n`
        : ''
    }${hasTherm && hasAdc ? `    float tempC = ${hasTherm.id}_GetTempC(volts, 3.3f);\n    (void)tempC;\n` : ''}${
      !hasPwm && !hasDac && !hasTherm && hasAdc && !hasFilter && !hasPid ? '    (void)volts;\n' : ''
    }${!hasPwm && !hasDac && !hasPid && hasFilter ? '    (void)filtered;\n' : ''}${
      hasLcd
        ? `    ${hasLcd.id}_Position(0, 0);\n    ${hasLcd.id}_PrintString("${projectName}");\n`
        : ''
    }    delay(20);`;

  const mainCpp = `#include <Arduino.h>
#include "cy_topdesign.h"

void setup() {
    Serial.begin(115200);
    CyGlobalIntEnable;

    /* Initialize all Embedded Creator TopDesign peripherals */
    TopDesign_Start();
    Serial.println("[TopDesign] ${projectName} initialized on ${target.shortLabel}");
}

void loop() {
    /* USER CODE BEGIN LOOP */
${defaultLoop}
    /* USER CODE END LOOP */
}
`;

  files.push({
    path: 'src/main.cpp',
    language: 'cpp',
    content: mainCpp,
  });

  return files;
}
