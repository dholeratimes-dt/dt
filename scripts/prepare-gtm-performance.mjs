import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const consolidationVariable = 'DT - Combined Google tag verified';
const primaryId = 'GT-T5PQ3QDN';
const secondaryIds = ['G-7TB2TDXYX0', 'AW-18098009906'];
const tagId = tag => tag.parameter?.find(parameter => parameter.key === 'tagId')?.value;

export function preparePerformanceDraft(source) {
  if (source.exportFormatVersion !== 2 || source.containerVersion?.container?.publicId !== 'GTM-NLL6M3PL') {
    throw new Error('Expected a version 2 export of GTM-NLL6M3PL.');
  }
  const draft = structuredClone(source);
  const version = draft.containerVersion;
  if (version.variable?.some(variable => variable.name === consolidationVariable)) {
    throw new Error('This export already contains the consolidation gate. Start from the original export.');
  }
  const googleTags = version.tag.filter(tag => tag.type === 'googtag');
  for (const id of [primaryId, ...secondaryIds]) {
    if (googleTags.filter(tag => tagId(tag) === id).length !== 1) {
      throw new Error(`Expected exactly one Google tag for ${id}.`);
    }
  }
  let nextId = Math.max(0, ...['tag', 'trigger', 'variable', 'customTemplate', 'folder'].flatMap(key =>
    (version[key] || []).map(item => Number(item[`${key}Id`]) || 0))) + 1;
  const common = { accountId: version.accountId, containerId: version.containerId };
  const triggerId = String(nextId++);
  const prerequisite = 'Leave this switch false until a Google tag administrator has reviewed settings, combined the three Google tags, and confirmed GT-T5PQ3QDN retains GA4 G-7TB2TDXYX0 and both Ads destinations AW-17011995425 and AW-18098009906. Combining Google tags is a separate account operation, not performed by this import. Preview every pageview and conversion before publishing.';
  version.variable = [...(version.variable || []), {
    ...common,
    variableId: String(nextId++),
    name: consolidationVariable,
    type: 'c',
    parameter: [{ type: 'TEMPLATE', key: 'value', value: 'false' }],
    notes: prerequisite,
  }];
  version.trigger = [...(version.trigger || []), {
    ...common,
    triggerId,
    name: 'DT - Suppress secondary configs AFTER verified combination',
    type: 'INIT',
    filter: [{
      type: 'EQUALS',
      parameter: [
        { type: 'TEMPLATE', key: 'arg0', value: `{{${consolidationVariable}}}` },
        { type: 'TEMPLATE', key: 'arg1', value: 'true' },
      ],
    }],
    notes: prerequisite,
  }];
  for (const tag of googleTags.filter(tag => secondaryIds.includes(tagId(tag)))) {
    // An exception on the same Initialization event is inactive by default.
    // Do not pause or remove these tags: they currently serve distinct products.
    tag.blockingTriggerId = [...(tag.blockingTriggerId || []), triggerId];
    tag.notes = [tag.notes, prerequisite].filter(Boolean).join('\n\n');
  }
  draft.exportTime = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return draft;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/prepare-gtm-performance.mjs <container-export.json> [output.json]');
  const output = resolve(process.argv[3] || 'artifacts/gtm/GTM-NLL6M3PL.performance-draft.json');
  const draft = preparePerformanceDraft(JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8')));
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(draft, null, 2) + '\n');
  console.log(JSON.stringify({ output, tags: draft.containerVersion.tag.length, consolidationEnabled: false }));
}
