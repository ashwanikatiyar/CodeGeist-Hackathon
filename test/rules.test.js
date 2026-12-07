import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/domain/rules.js';
import { decideNotice } from '../src/domain/notice.js';
import { affectedBy, readIssueEvent } from '../src/domain/relevance.js';
import { findSentences } from '../src/domain/detect.js';
import * as v from '../src/domain/validate.js';

const TODAY = '2026-12-07';
const risk = { fixIssueKey: 'SHOP-2', area: 'checkout', acceptedOn: '2026-11-01', expiresOn: '2027-03-01' };
const okFix = { status: 'ok', done: false, resolution: null, statusName: 'To Do' };
const facts = (over = {}) => ({ fix: okFix, owner: { status: 'ok', active: true }, releases: { status: 'ok', items: [] }, ...over });
const codes = (r) => r.reasons.map((x) => x.code);
const releases = [
  { version: '1.1', released: false, releaseDate: '2026-12-15' },
  { version: '1.0', released: true, releaseDate: '2026-11-20' },
];

test('holds when every condition is still true', () => {
  assert.equal(evaluate(risk, facts(), TODAY).state, 'HOLDING');
});
test("breaks when the fix is closed as Won't Do (curly apostrophe too)", () => {
  const r = evaluate(risk, facts({ fix: { ...okFix, done: true, resolution: 'Won’t Do' } }), TODAY);
  assert.equal(r.state, 'BROKEN');
  assert.deepEqual(codes(r), ['FIX_ABANDONED']);
});
test('is fixed when the fix is really done', () => {
  assert.equal(evaluate(risk, facts({ fix: { ...okFix, done: true, resolution: 'Done' } }), TODAY).state, 'FIXED');
});
test('breaks when the fix disappears', () => {
  assert.deepEqual(codes(evaluate(risk, facts({ fix: { status: 'missing' } }), TODAY)), ['FIX_MISSING']);
});
test('warns near expiry and breaks after it', () => {
  assert.equal(evaluate({ ...risk, expiresOn: '2026-12-14' }, facts(), TODAY).state, 'WARNING');
  assert.equal(evaluate({ ...risk, expiresOn: TODAY }, facts(), TODAY).state, 'WARNING');
  assert.equal(evaluate({ ...risk, expiresOn: '2026-12-06' }, facts(), TODAY).state, 'BROKEN');
});
test('breaks when the owner is deactivated', () => {
  assert.deepEqual(codes(evaluate(risk, facts({ owner: { status: 'ok', active: false } }), TODAY)), ['OWNER_INACTIVE']);
});
test('editing labels re-checks risks that watch an area', () => {
  assert.equal(affectedBy({ area: 'payments' }, { issueId: '9', changedFields: ['labels'] }), true);
});

test('breaks when the area ships or is about to ship', () => {
  const r = evaluate(risk, facts({ releases: { status: 'ok', items: releases } }), TODAY);
  assert.deepEqual(codes(r), ['SHIPPED_UNFIXED', 'SHIPPING_UNFIXED']);
});
test('ignores acknowledged, old and far-off releases', () => {
  const items = [...releases, { version: '0.9', released: true, releaseDate: '2026-10-01' }, { version: '2.0', released: false, releaseDate: '2027-02-01' }];
  const r = evaluate({ ...risk, acknowledgedReleases: ['1.0', '1.1'] }, facts({ releases: { status: 'ok', items } }), TODAY);
  assert.equal(r.state, 'HOLDING');
});
test('never shows green when a check failed', () => {
  assert.equal(evaluate(risk, facts({ owner: { status: 'error' } }), TODAY).state, 'UNKNOWN');
  assert.equal(evaluate(risk, facts({ releases: { status: 'error', items: [] } }), TODAY).state, 'UNKNOWN');
});

test('announces each new breakage once, even when checks are flaky', () => {
  const broken = (...c) => ({ state: 'BROKEN', reasons: c.map((code) => ({ severity: 'broken', code })) });
  const first = decideNotice([], broken('FIX_ABANDONED'));
  assert.equal(first.announce, true);
  assert.equal(decideNotice(first.next, broken('FIX_ABANDONED')).announce, false);
  const flaky = decideNotice(first.next, { state: 'UNKNOWN', reasons: [{ severity: 'unknown', code: 'FIX_UNKNOWN' }] });
  assert.equal(decideNotice(flaky.next, broken('FIX_ABANDONED')).announce, false);
  assert.equal(decideNotice(first.next, broken('FIX_ABANDONED', 'EXPIRED')).announce, true);
  const fine = { state: 'HOLDING', reasons: [] };
  assert.equal(decideNotice(first.next, fine).recovered, true);
  assert.equal(decideNotice([], fine).recovered, false);
  assert.equal(flaky.next.length > 0 && flaky.recovered, false);
});

test('only re-checks risks an issue event can change', () => {
  const r = { fixIssueId: '2', area: 'checkout' };
  assert.equal(affectedBy(r, { issueId: '2', changedFields: ['summary'] }), true);
  assert.equal(affectedBy(r, { issueId: '9', changedFields: ['summary'] }), false);
  assert.equal(affectedBy(r, { issueId: '9', changedFields: ['Fix Version'] }), true);
  assert.equal(affectedBy(r, { issueId: '9', changedFields: ['components'] }), true);
  assert.equal(affectedBy({ fixIssueId: '2' }, { issueId: '9', changedFields: null }), false);
  assert.deepEqual(readIssueEvent({ issue: { id: 9, fields: { project: { id: 1 } } } }), { projectId: '1', issueId: '9', changedFields: null });
});

test('validates keys and dates', () => {
  assert.equal(v.issueKey('shop-12', 'SHOP'), 'SHOP-12');
  assert.throws(() => v.issueKey('HR-1', 'SHOP'));
  assert.throws(() => v.issueKey('SHOP-1/../x', 'SHOP'));
  assert.throws(() => v.date('2027-02-31'));
  assert.throws(() => v.expiry('2026-12-06', TODAY), /past/);
  assert.throws(() => v.expiry('2028-01-01', TODAY), /one year/);
  assert.equal(v.expiry('', TODAY), '2027-03-07');
});

test('detects security shortcuts and ignores ordinary ones', () => {
  assert.equal(findSentences('We temporarily disabled the auth check.').length, 1);
  assert.equal(findSentences('The blue button is a workaround for now.').length, 0);
});
