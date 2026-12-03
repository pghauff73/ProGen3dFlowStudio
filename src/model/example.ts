import type { Design } from './types';

export function exampleDesign(): Design {
  return {
    name: 'Coolant loop example',
    components: [
      {
        id: 'cmp_reservoir',
        name: 'Reservoir',
        notes: 'Holds the coolant volume.',
        position: { x: 40, y: 140 },
        interfaces: [
          { id: 'if_res_out', name: 'Coolant out', direction: 'output', type: 'fluid', notes: '' },
          { id: 'if_res_in', name: 'Coolant return', direction: 'input', type: 'fluid', notes: '' },
        ],
      },
      {
        id: 'cmp_pump',
        name: 'Pump',
        notes: 'Circulates coolant around the loop.',
        position: { x: 360, y: 40 },
        interfaces: [
          { id: 'if_pump_in', name: 'Suction', direction: 'input', type: 'fluid', notes: '' },
          { id: 'if_pump_out', name: 'Discharge', direction: 'output', type: 'fluid', notes: '' },
          { id: 'if_pump_pwr', name: 'Power in', direction: 'input', type: 'electrical', notes: '24 V DC' },
        ],
      },
      {
        id: 'cmp_hx',
        name: 'Heat exchanger',
        notes: 'Rejects heat from the coolant.',
        position: { x: 680, y: 140 },
        interfaces: [
          { id: 'if_hx_in', name: 'Hot side in', direction: 'input', type: 'fluid', notes: '' },
          { id: 'if_hx_out', name: 'Cooled out', direction: 'output', type: 'fluid', notes: '' },
        ],
      },
    ],
    connections: [
      {
        id: 'con_res_pump',
        name: 'Supply line',
        description: 'Coolant from reservoir to pump',
        sourceInterfaceId: 'if_res_out',
        targetInterfaceId: 'if_pump_in',
      },
      {
        id: 'con_pump_hx',
        name: 'Hot line',
        description: 'Pressurised coolant to heat exchanger',
        sourceInterfaceId: 'if_pump_out',
        targetInterfaceId: 'if_hx_in',
      },
      {
        id: 'con_hx_res',
        name: 'Return line',
        description: 'Cooled coolant back to reservoir',
        sourceInterfaceId: 'if_hx_out',
        targetInterfaceId: 'if_res_in',
      },
    ],
  };
}
