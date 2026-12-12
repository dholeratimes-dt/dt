import assert from 'node:assert/strict';
import test from 'node:test';
import { consolidationVariable, preparePerformanceDraft } from '../scripts/prepare-gtm-performance.mjs';

function fixture() {
  return {
    exportFormatVersion: 2,
    containerVersion: {
      accountId: 'account', containerId: 'container',
      container: { publicId: 'GTM-NLL6M3PL' },
      tag: [
        ...['GT-T5PQ3QDN', 'G-7TB2TDXYX0', 'AW-18098009906'].map((id, index) => ({
          tagId: String(index + 1), name: id, type: 'googtag',
          firingTriggerId: ['2147479573'],
          parameter: [{ key: 'tagId', type: 'TEMPLATE', value: id }],
          consentSettings: { consentStatus: 'NOT_SET' },
        })),
        { tagId: '40', type: 'cvt_pixel', parameter: [{ key: 'pixelId', value: 'pixel' }], firingTriggerId: ['2147479553'] },
        { tagId: '60', type: 'gaawe', parameter: [{ key: 'eventName', value: 'lead_form' }], firingTriggerId: ['34'] },
      ],
      trigger: [{ triggerId: '34', type: 'CUSTOM_EVENT', name: 'Lead' }],
      variable: [{ variableId: '57', name: 'Existing event settings', type: 'gtes' }],
      customTemplate: [{ templateId: '39', templateData: 'Existing attribution helper and permissions' }],
    },
  };
}

test('the default draft retains tracking and leaves source data unchanged', () => {
  const source = fixture();
  const original = structuredClone(source);
  const draft = preparePerformanceDraft(source).containerVersion;
  assert.deepEqual(source, original);
  assert.equal(draft.tag.length, source.containerVersion.tag.length);
  assert.deepEqual(draft.tag[0], source.containerVersion.tag[0]);
  assert.deepEqual(draft.tag.slice(3), source.containerVersion.tag.slice(3));
  assert.deepEqual(draft.customTemplate, source.containerVersion.customTemplate);
  const flag = draft.variable.find(variable => variable.name === consolidationVariable);
  assert.equal(flag.parameter[0].value, 'false');
  assert.ok(draft.tag.every(tag => !tag.paused));
});

test('only the two secondary configs get a gated Initialization exception', () => {
  const source = fixture();
  const draft = preparePerformanceDraft(source).containerVersion;
  const exception = draft.trigger.at(-1);
  assert.equal(exception.type, 'INIT');
  assert.equal(exception.filter[0].parameter[1].value, 'true');
  for (const index of [1, 2]) {
    const { blockingTriggerId, notes, ...tag } = draft.tag[index];
    assert.deepEqual(tag, source.containerVersion.tag[index]);
    assert.deepEqual(blockingTriggerId, [exception.triggerId]);
    assert.match(notes, /both Ads destinations/);
  }
  assert.deepEqual(draft.trigger.slice(0, -1), source.containerVersion.trigger);
  assert.deepEqual(draft.variable.slice(0, -1), source.containerVersion.variable);
  assert.ok(!['34', '39', '40', '57', '60'].includes(exception.triggerId));
});

test('unknown containers, missing destinations, and repeat imports are rejected', () => {
  const wrong = fixture();
  wrong.containerVersion.container.publicId = 'GTM-OTHER';
  assert.throws(() => preparePerformanceDraft(wrong), /Expected a version 2 export/);
  const missing = fixture();
  missing.containerVersion.tag.splice(1, 1);
  assert.throws(() => preparePerformanceDraft(missing), /exactly one Google tag/);
  assert.throws(() => preparePerformanceDraft(preparePerformanceDraft(fixture())), /already contains/);
});
