/**
 * Plinthwise catalogue: phases → categories → sub-categories → items.
 * Pure data. No maths here: an item that the engine can calculate names its `engine` kind,
 * everything else is priced by quantity × rate typed by the user.
 * Units are SI (converted for display at the edges): m, m2, m3, kg, plus counts.
 */

export type CatalogueUnit = 'm' | 'm2' | 'm3' | 'kg' | 'nr' | 'point' | 'set' | 'day' | 'lot';
/** Engine-backed estimate kinds the web app already knows how to calculate. */
export type EngineKind = 'slab' | 'steel' | 'wall' | 'plaster' | 'tiles' | 'paint' | 'electric';
export type SpecTier = 'economy' | 'standard' | 'luxury';

export interface CatalogueItem {
  id: string;
  name: string;
  unit: CatalogueUnit;
  /** Set when packages/engine calculates the quantity and materials for this item. */
  engine?: EngineKind;
  /** Optional short spec per quality tier. */
  spec?: Partial<Record<SpecTier, string>>;
  /** Other names people search for (local or trade words). */
  aka?: string[];
}
export interface SubCategory { id: string; name: string; items: CatalogueItem[] }
export interface Category { id: string; name: string; aka?: string[]; subs: SubCategory[] }
export interface Phase { id: string; name: string; summary: string; categories: Category[] }

type I = [id: string, name: string, unit: CatalogueUnit, extra?: Omit<CatalogueItem, 'id' | 'name' | 'unit'>];
const sub = (id: string, name: string, items: I[]): SubCategory => ({
  id, name, items: items.map(([iid, iname, unit, extra]) => ({ id: iid, name: iname, unit, ...extra })),
});

export const catalogue: Phase[] = [
  {
    id: 'pre', name: 'Before you build', summary: 'Site, permits and setting out',
    categories: [
      { id: 'site', name: 'Site preparation', subs: [
        sub('site-clear', 'Clearing and demolition', [
          ['site-clearing', 'Site clearing and grubbing', 'm2'],
          ['demolition', 'Demolition of existing structure', 'm2'],
          ['debris-removal', 'Debris removal and disposal', 'm3', { aka: ['malba'] }],
          ['tree-removal', 'Tree removal', 'nr'],
        ]),
        sub('site-setup', 'Site setup', [
          ['setting-out', 'Setting out and levels', 'lot'],
          ['site-fencing', 'Temporary site fencing / hoarding', 'm'],
          ['site-office', 'Site office and store', 'lot'],
          ['temp-power-water', 'Temporary power and water', 'lot'],
        ]),
        sub('site-survey', 'Survey and testing', [
          ['soil-test', 'Soil investigation report', 'lot'],
          ['land-survey', 'Land survey', 'lot'],
        ]),
      ]},
      { id: 'fees', name: 'Design, permits and fees', subs: [
        sub('design', 'Design', [
          ['arch-drawings', 'Architectural drawings', 'lot', { aka: ['naqsha'] }],
          ['struct-design', 'Structural design', 'lot'],
          ['mep-design', 'MEP (services) design', 'lot'],
        ]),
        sub('approvals', 'Approvals', [
          ['building-permit', 'Building permit / map approval', 'lot'],
          ['utility-connections', 'Utility connection fees', 'lot'],
        ]),
      ]},
    ],
  },
  {
    id: 'grey', name: 'Grey structure', summary: 'Foundations, frame, walls and roof',
    categories: [
      { id: 'earthwork', name: 'Earthwork', aka: ['khudai'], subs: [
        sub('excavation', 'Excavation', [
          ['excavation-foundation', 'Excavation for foundations', 'm3', { aka: ['khudai'] }],
          ['excavation-basement', 'Basement excavation', 'm3'],
        ]),
        sub('fill', 'Backfill and compaction', [
          ['backfill', 'Backfill with excavated soil', 'm3', { aka: ['bharai'] }],
          ['sand-fill', 'Sand filling under floors', 'm3'],
          ['compaction', 'Compaction', 'm2'],
          ['anti-termite', 'Anti-termite treatment', 'm2'],
        ]),
      ]},
      { id: 'concrete', name: 'Concrete work', aka: ['RCC', 'lintel'], subs: [
        sub('pcc', 'Plain concrete (PCC / blinding)', [
          ['pcc-blinding', 'Lean concrete / blinding under footings', 'm3', { engine: 'slab' }],
          ['pcc-floor', 'Plain concrete floor bed', 'm3', { engine: 'slab' }],
        ]),
        sub('rcc', 'Reinforced concrete (RCC)', [
          ['rcc-footing', 'Footings and raft', 'm3', { engine: 'slab', aka: ['foundation'] }],
          ['rcc-column', 'Columns', 'm3'],
          ['rcc-beam', 'Beams and plinth beams', 'm3', { aka: ['DPC beam'] }],
          ['rcc-slab', 'Roof and floor slabs', 'm3', { engine: 'slab', aka: ['lenter', 'lintel'] }],
          ['rcc-stairs', 'Staircase', 'm3'],
          ['rcc-lintel', 'Lintels and sunshades', 'm3', { aka: ['chajja'] }],
        ]),
        sub('rebar', 'Reinforcement steel', [
          ['rebar-slab', 'Slab mesh reinforcement', 'kg', { engine: 'steel', aka: ['sariya'] }],
          ['rebar-other', 'Reinforcement for columns, beams, footings', 'kg', { aka: ['sariya'] }],
        ]),
        sub('formwork', 'Formwork', [
          ['formwork', 'Formwork / shuttering', 'm2', { aka: ['shuttering'] }],
        ]),
      ]},
      { id: 'masonry', name: 'Masonry', aka: ['chunai'], subs: [
        sub('walls', 'Walls', [
          ['brick-wall', 'Brick wall', 'm2', { engine: 'wall', aka: ['eent', 'chunai'] }],
          ['block-wall', 'Concrete block wall', 'm2', { engine: 'wall' }],
          ['boundary-wall', 'Boundary wall', 'm2', { engine: 'wall', aka: ['char diwari'] }],
          ['stone-masonry', 'Stone masonry', 'm3'],
        ]),
        sub('dpc', 'Damp proofing', [
          ['dpc', 'Damp-proof course (DPC)', 'm2'],
        ]),
      ]},
      { id: 'framing', name: 'Timber or steel frame', subs: [
        sub('timber-frame', 'Timber framing', [
          ['stud-walls', 'Stud walls', 'm2'],
          ['floor-joists', 'Floor joists', 'm2'],
          ['roof-trusses', 'Roof trusses / rafters', 'm2'],
          ['sheathing', 'Sheathing (OSB / plywood)', 'm2'],
        ]),
        sub('steel-frame', 'Structural steel', [
          ['steel-structure', 'Structural steel members', 'kg'],
        ]),
      ]},
      { id: 'roofing', name: 'Roofing and waterproofing', subs: [
        sub('roof-cover', 'Roof covering', [
          ['roof-tiles', 'Roof tiles / shingles', 'm2'],
          ['metal-roof', 'Metal roof sheets', 'm2'],
          ['gutters', 'Gutters and downpipes', 'm'],
        ]),
        sub('waterproof', 'Waterproofing and insulation', [
          ['roof-waterproofing', 'Roof waterproofing membrane', 'm2'],
          ['roof-insulation', 'Roof insulation', 'm2', { aka: ['thermopore'] }],
          ['mud-tile-roof', 'Mud plaster and tile roof treatment', 'm2', { aka: ['mitti', 'tiles'] }],
          ['wet-area-waterproofing', 'Bathroom / wet area waterproofing', 'm2'],
        ]),
      ]},
    ],
  },
  {
    id: 'services', name: 'Services (MEP)', summary: 'Electrical, plumbing, gas, cooling',
    categories: [
      { id: 'electrical', name: 'Electrical', aka: ['bijli', 'wiring'], subs: [
        sub('elec-points', 'Wiring and points', [
          ['elec-points', 'Light, fan, socket and switch points', 'point', { engine: 'electric', aka: ['wiring'] }],
          ['power-points', 'Power points (AC, geyser, kitchen)', 'point', { engine: 'electric' }],
          ['conduit', 'Conduit and boxes', 'm'],
        ]),
        sub('elec-dist', 'Distribution', [
          ['main-db', 'Distribution board with breakers', 'nr', { aka: ['DB'] }],
          ['main-cable', 'Main supply cable', 'm'],
          ['earthing', 'Earthing / grounding', 'set'],
        ]),
        sub('elec-fixtures', 'Fixtures', [
          ['light-fittings', 'Light fittings', 'nr', { spec: { economy: 'Basic LED batten', standard: 'LED panels and downlights', luxury: 'Designer and cove lighting' } }],
          ['ceiling-fans', 'Ceiling fans', 'nr', { aka: ['pankha'] }],
          ['switch-plates', 'Switch and socket plates', 'nr'],
        ]),
        sub('elec-low', 'Low voltage and backup', [
          ['data-tv', 'Data, TV and CCTV points', 'point'],
          ['solar', 'Solar system', 'set'],
          ['ups-wiring', 'UPS / inverter wiring', 'set'],
          ['generator', 'Generator and changeover', 'set'],
        ]),
      ]},
      { id: 'plumbing', name: 'Plumbing', aka: ['pipe', 'sanitary'], subs: [
        sub('water-supply', 'Water supply', [
          ['supply-pipes', 'Supply pipes (PPR / PEX / copper)', 'm'],
          ['water-tank', 'Water tanks (overhead / underground)', 'nr', { aka: ['tanki'] }],
          ['water-pump', 'Water pump / pressure pump', 'nr', { aka: ['motor'] }],
          ['water-heater', 'Water heater', 'nr', { aka: ['geyser'] }],
          ['bore', 'Bore / well', 'lot'],
        ]),
        sub('drainage', 'Drainage and sewer', [
          ['drain-pipes', 'Drain and soil pipes (uPVC)', 'm'],
          ['manholes', 'Manholes / inspection chambers', 'nr', { aka: ['gutter'] }],
          ['floor-traps', 'Floor drains / traps', 'nr'],
          ['septic', 'Septic tank', 'nr'],
        ]),
        sub('sanitary', 'Sanitary fittings', [
          ['wc', 'WC / toilet', 'nr', { aka: ['commode'], spec: { economy: 'Local floor-mounted', standard: 'Branded floor-mounted', luxury: 'Wall-hung with concealed cistern' } }],
          ['basin', 'Wash basin and vanity', 'nr'],
          ['shower-set', 'Shower and mixer set', 'set'],
          ['kitchen-sink', 'Kitchen sink', 'nr'],
          ['bath-accessories', 'Bathroom accessories', 'set'],
        ]),
      ]},
      { id: 'gas', name: 'Gas', subs: [
        sub('gas-line', 'Gas piping', [
          ['gas-pipes', 'Gas pipe line', 'm'],
          ['gas-points', 'Gas points', 'point'],
        ]),
      ]},
      { id: 'hvac', name: 'Heating and cooling', subs: [
        sub('hvac-units', 'Units and piping', [
          ['split-ac', 'Split AC (supply and fix)', 'nr'],
          ['ac-piping', 'AC copper piping and drain', 'm'],
          ['ducting', 'Ducting', 'm2'],
          ['exhaust-fans', 'Exhaust fans', 'nr'],
        ]),
      ]},
      { id: 'fire', name: 'Fire safety', subs: [
        sub('fire-items', 'Detection and protection', [
          ['smoke-detectors', 'Smoke detectors', 'nr'],
          ['extinguishers', 'Fire extinguishers', 'nr'],
        ]),
      ]},
    ],
  },
  {
    id: 'finishing', name: 'Finishing', summary: 'Plaster, floors, woodwork, paint',
    categories: [
      { id: 'plaster', name: 'Plaster and ceilings', aka: ['palastar'], subs: [
        sub('plaster-walls', 'Wall plaster', [
          ['cement-plaster', 'Cement plaster', 'm2', { engine: 'plaster' }],
          ['gypsum-plaster', 'Gypsum plaster / skim coat', 'm2'],
        ]),
        sub('ceilings', 'Ceilings', [
          ['false-ceiling', 'False ceiling (gypsum board)', 'm2'],
          ['drywall', 'Drywall partitions', 'm2'],
          ['cornice', 'Cornice and mouldings', 'm'],
        ]),
      ]},
      { id: 'flooring', name: 'Flooring and tiling', aka: ['farsh'], subs: [
        sub('floor-tiles', 'Tiles', [
          ['floor-tiles', 'Floor tiles (ceramic / porcelain)', 'm2', { engine: 'tiles', spec: { economy: 'Local ceramic', standard: 'Porcelain 600×600', luxury: 'Large-format porcelain' } }],
          ['wall-tiles', 'Wall tiles (kitchen / bath)', 'm2', { engine: 'tiles' }],
          ['skirting', 'Skirting', 'm'],
        ]),
        sub('floor-other', 'Other floors', [
          ['marble', 'Marble / granite flooring', 'm2'],
          ['terrazzo', 'Terrazzo / chips flooring', 'm2', { aka: ['chips'] }],
          ['wood-floor', 'Wood / laminate flooring', 'm2'],
          ['screed', 'Floor screed', 'm2'],
          ['stair-cladding', 'Stair treads and risers', 'm'],
        ]),
      ]},
      { id: 'carpentry', name: 'Carpentry and woodwork', aka: ['lakri', 'woodwork', 'joinery'], subs: [
        sub('wood-doors', 'Doors', [
          ['main-door', 'Main entrance door', 'nr', { aka: ['lakri'], spec: { economy: 'Solid core flush door', standard: 'Hardwood panel door', luxury: 'Solid teak / designer door' } }],
          ['internal-door', 'Internal doors', 'nr', { aka: ['lakri'] }],
          ['door-frames', 'Door frames (chowkat)', 'nr', { aka: ['chowkat'] }],
          ['door-hardware', 'Door hardware (locks, hinges, handles)', 'set'],
        ]),
        sub('wood-fitted', 'Fitted woodwork', [
          ['kitchen-cabinets', 'Kitchen cabinets', 'm', { spec: { economy: 'Laminated board', standard: 'MDF with lacquer', luxury: 'Solid wood / high gloss' } }],
          ['wardrobes', 'Built-in wardrobes', 'm2', { aka: ['almari'] }],
          ['vanity-units', 'Vanity units', 'nr'],
          ['wall-panelling', 'Wall panelling', 'm2'],
          ['stair-railing-wood', 'Wooden stair handrail', 'm'],
        ]),
        sub('wood-polish', 'Polish', [
          ['wood-polish', 'Wood polish / lacquer', 'm2'],
        ]),
      ]},
      { id: 'windows', name: 'Windows and glazing', subs: [
        sub('window-items', 'Windows', [
          ['alu-windows', 'Aluminium windows', 'm2'],
          ['upvc-windows', 'uPVC windows', 'm2'],
          ['wood-windows', 'Wooden windows', 'm2', { aka: ['lakri'] }],
          ['glass', 'Glass and glazing', 'm2'],
          ['mosquito-mesh', 'Mosquito mesh / fly screens', 'm2', { aka: ['jali'] }],
        ]),
      ]},
      { id: 'metalwork', name: 'Metal work', aka: ['grill'], subs: [
        sub('metal-items', 'Steel and iron work', [
          ['window-grills', 'Window grills', 'm2', { aka: ['grill'] }],
          ['steel-gate', 'Main gate', 'nr'],
          ['steel-railing', 'Stair / balcony railing', 'm'],
          ['ss-railing', 'Stainless steel / glass railing', 'm'],
        ]),
      ]},
      { id: 'paint', name: 'Painting', aka: ['rang'], subs: [
        sub('paint-walls', 'Walls and ceilings', [
          ['interior-paint', 'Interior emulsion', 'm2', { engine: 'paint', spec: { economy: 'Distemper', standard: 'Matt emulsion', luxury: 'Washable silk / designer finish' } }],
          ['exterior-paint', 'Exterior weather paint', 'm2', { engine: 'paint' }],
          ['putty', 'Wall putty / filler', 'm2'],
        ]),
        sub('paint-other', 'Other surfaces', [
          ['enamel-paint', 'Enamel paint on metal and wood', 'm2'],
          ['texture-coat', 'Texture coat', 'm2'],
        ]),
      ]},
    ],
  },
  {
    id: 'external', name: 'External and handover', summary: 'Outside works, cleaning, labour extras',
    categories: [
      { id: 'external-works', name: 'External works', subs: [
        sub('hardscape', 'Hard landscape', [
          ['paving', 'Paving / pavers', 'm2'],
          ['driveway', 'Driveway', 'm2'],
          ['external-drain', 'External drains', 'm'],
        ]),
        sub('softscape', 'Soft landscape', [
          ['lawn', 'Lawn / grass', 'm2'],
          ['planting', 'Planting', 'nr'],
        ]),
        sub('facade', 'Facade', [
          ['stone-cladding', 'Stone / tile cladding', 'm2'],
          ['facade-lighting', 'Facade lighting', 'nr'],
        ]),
      ]},
      { id: 'general', name: 'General and labour', subs: [
        sub('labour', 'Labour', [
          ['labour-mason', 'Mason (mistri)', 'day', { aka: ['mistri'] }],
          ['labour-helper', 'Helper / labourer', 'day', { aka: ['mazdoor'] }],
          ['labour-carpenter', 'Carpenter', 'day', { aka: ['tarkhan', 'lakri'] }],
          ['labour-plumber', 'Plumber', 'day'],
          ['labour-electrician', 'Electrician', 'day'],
        ]),
        sub('site-running', 'Site running', [
          ['scaffolding', 'Scaffolding', 'm2', { aka: ['parat'] }],
          ['water-curing', 'Water for construction and curing', 'lot'],
          ['equipment-hire', 'Equipment hire', 'day'],
          ['cleaning', 'Final cleaning', 'm2'],
        ]),
      ]},
    ],
  },
];

/** All items flattened with their path, for search and lookup. */
export interface FlatItem extends CatalogueItem { phase: Phase; category: Category; sub: SubCategory }
export const allItems: FlatItem[] = catalogue.flatMap(phase =>
  phase.categories.flatMap(category =>
    category.subs.flatMap(s => s.items.map(item => ({ ...item, phase, category, sub: s })))));

export const getItem = (id: string) => allItems.find(item => item.id === id);

/** Case-insensitive search across item, sub-category, category names and aka words. */
export function searchItems(query: string): FlatItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return allItems;
  return allItems.filter(item => {
    const hay = [item.name, item.sub.name, item.category.name, ...(item.aka || []), ...(item.category.aka || [])]
      .join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

export const UNIT_LABELS: Record<CatalogueUnit, string> = {
  m: 'per m', m2: 'per m²', m3: 'per m³', kg: 'per kg', nr: 'each', point: 'per point', set: 'per set', day: 'per day', lot: 'lump sum',
};
