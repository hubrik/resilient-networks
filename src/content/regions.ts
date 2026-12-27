// Region packs. The preparation path in steps.ts is general guidance that
// works anywhere. A region pack layers local wording, how-to notes, links and
// extra tasks on top. Packs form a chain (world -> province -> district), and
// the most local pack wins.
//
// The packs below ship inside the app so a first launch works with no
// connection. Newer versions and other regions are downloaded when online
// (see lib/region.ts) and kept on the phone.
import type { Help, Link, Step, Task } from './steps';

export type RegionPack = {
  id: string;
  name: string;
  /** Pack this one builds on. */
  parent?: string;
  version: number;
  /** Rough bounding box [west, south, east, north], used on the phone to suggest a region. */
  bbox?: [number, number, number, number];
  /** One line saying what the pack adds. */
  blurb: string;
  /** Official sources the content was checked against. */
  sources?: string[];
  /** Step overrides, by step id. */
  steps?: Record<string, { title?: string; summary?: string; why?: string; link?: Link }>;
  /** Task overrides, by "stepId.taskKey". */
  tasks?: Record<string, { label?: string } & Help>;
  /** Extra tasks, by step id. */
  add?: Record<string, Task[]>;
};

export type RegionInfo = Pick<RegionPack, 'id' | 'name' | 'parent' | 'version' | 'bbox' | 'blurb'>;

export const WORLD = 'world';

export const BUNDLED: RegionPack[] = [
  {
    id: WORLD,
    name: 'General guidance',
    version: 1,
    blurb: 'Works anywhere. No local links.',
  },
  {
    id: 'ca-bc',
    name: 'British Columbia',
    parent: WORLD,
    version: 2,
    bbox: [-139.1, 48.2, -114.0, 60.0],
    blurb: 'PreparedBC, EmergencyInfoBC, FireSmart BC and DriveBC links.',
    sources: ['PreparedBC', 'EmergencyInfoBC', 'FireSmart BC', 'DriveBC'],
    steps: {
      warnings: { why: 'In BC, evacuation alerts and orders come from your local government or First Nation. Have more than one way to hear them.' },
      bag: { link: { label: 'PreparedBC grab-and-go bag list', url: 'https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/emergency-preparedness-response-recovery/embc/preparedbc/preparedbc-guides/printable_grab-and-go_bag_list.pdf' } },
      stay: { link: { label: 'PreparedBC emergency kit list', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/build-an-emergency-kit-and-grab-and-go-bag' } },
      plan: { link: { label: 'PreparedBC: make your plan', url: 'https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/make-your-plan' } },
      firesmart: { title: 'FireSmart your home', link: { label: 'FireSmart BC', url: 'https://firesmartbc.ca/' } },
    },
    tasks: {
      'warnings.regional': {
        label: "Sign up for your local emergency alerts",
        info: 'Your municipality, regional district or First Nation sends evacuation alerts and orders. Search its website for "emergency alerts" and register your phone.',
      },
      'warnings.eibc': {
        label: 'Save EmergencyInfoBC on your phone',
        info: 'EmergencyInfoBC posts verified evacuation alerts and orders for the whole province. Open it, then use Share and "Add to Home Screen".',
        link: { label: 'Open EmergencyInfoBC', url: 'https://www.emergencyinfobc.gov.bc.ca/' },
      },
      'routes.main': {
        info: 'Check DriveBC for closures before you travel. Highways can close with little warning in fire and avalanche season.',
        link: { label: 'Open DriveBC', url: 'https://www.drivebc.ca/' },
      },
    },
  },
  {
    id: 'ca-bc-rdck',
    name: 'Central Kootenay',
    parent: 'ca-bc',
    version: 1,
    bbox: [-118.4, 49.0, -116.0, 50.95],
    blurb: 'Regional District of Central Kootenay alerts and FireSmart program. Covers Nelson, Castlegar, Creston, Kaslo, Nakusp and the valleys between.',
    sources: ['Regional District of Central Kootenay (rdck.ca)'],
    steps: {
      warnings: { why: 'In the Kootenays, evacuation alerts can come fast and cell signal can drop. Have more than one way to hear them.' },
      routes: { why: 'Many Kootenay communities have one main road. Know a second way, and drive it once.' },
    },
    tasks: {
      'warnings.regional': {
        label: 'Sign up for RDCK emergency alerts',
        info: 'The Regional District of Central Kootenay sends evacuation alerts and orders through Voyent Alert!. You can get them by app, text, phone call or email. Register each address you care about, and save the numbers listed on the page so alerts are not mistaken for spam.',
        link: { label: 'Open RDCK alert sign-up', url: 'https://rdck.ca/emergencynotification' },
      },
    },
    add: {
      firesmart: [
        {
          key: 'assessment', type: 'check', label: 'Book a free FireSmart home assessment',
          info: 'The RDCK FireSmart program offers home assessments, and rebates for some of the work they recommend.',
          link: { label: 'Open RDCK FireSmart', url: 'https://rdck.ca/firesmart' },
        },
      ],
    },
  },
];

/** The pack and its ancestors, general first. Unknown ids fall back to the world pack. */
export function chain(id: string, packs: Record<string, RegionPack>): RegionPack[] {
  const out: RegionPack[] = [];
  const seen = new Set<string>();
  let cur: RegionPack | undefined = packs[id] ?? packs[WORLD];
  while (cur && !seen.has(cur.id)) {
    out.unshift(cur);
    seen.add(cur.id);
    cur = cur.parent ? packs[cur.parent] : undefined;
  }
  return out;
}

/** The general steps with a region's packs layered on top. */
export function applyRegion(steps: Step[], packs: RegionPack[]): Step[] {
  return steps.map((step) => {
    let s: Step = step;
    for (const p of packs) {
      const o = p.steps?.[step.id];
      if (o) s = { ...s, ...o };
      if (s.tasks === 'kit') continue;
      let tasks = s.tasks.map((t) => {
        const ov = p.tasks?.[`${step.id}.${t.key}`];
        return ov ? ({ ...t, ...ov } as Task) : t;
      });
      const extra = p.add?.[step.id];
      if (extra) tasks = [...tasks.filter((t) => !extra.some((e) => e.key === t.key)), ...extra];
      s = { ...s, tasks };
    }
    return s;
  });
}

const area = (b: [number, number, number, number]) => (b[2] - b[0]) * (b[3] - b[1]);

/** The most local region containing a point, worked out on the phone. */
export function matchRegion<T extends RegionInfo>(lat: number, lon: number, regions: T[]): T | undefined {
  return regions
    .filter((r) => r.bbox && lon >= r.bbox[0] && lon <= r.bbox[2] && lat >= r.bbox[1] && lat <= r.bbox[3])
    .sort((a, b) => area(a.bbox!) - area(b.bbox!))[0];
}

export const info = ({ id, name, parent, version, bbox, blurb }: RegionPack): RegionInfo => ({ id, name, parent, version, bbox, blurb });
