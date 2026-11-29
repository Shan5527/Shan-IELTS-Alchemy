import test from 'node:test';
import assert from 'node:assert/strict';
import { canPerformAction } from './permissionManager';
import { applyAuthoritativeOperation } from './synchronization';
import {
  decodeSignalPacket,
  encodeSignalPacket,
  type GuestAnswerSignal,
  type HostOfferSignal,
} from './signalling';
import type { AuthoritativeRoomState, SyncOperation } from './types';
import { createInitialStudioProject } from '../weekdaySeries/seriesRegistry';

function makeRoomState(): AuthoritativeRoomState {
  const project = createInitialStudioProject('friday');
  const now = Date.now();
  return {
    roomId: 'ALCH-TEST01',
    roomName: 'Friday Sprint',
    hostPeerId: 'host-1',
    revision: 1,
    editingLocked: false,
    project,
    participants: [
      {
        peerId: 'host-1',
        displayName: 'HostA',
        role: 'HOST',
        color: '#2E5A44',
        status: 'online',
        activeSection: null,
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      },
      {
        peerId: 'ed-1',
        displayName: 'EditorB',
        role: 'EDITOR',
        color: '#A96B1A',
        status: 'online',
        activeSection: null,
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      },
      {
        peerId: 'sw-1',
        displayName: 'WriterC',
        role: 'SCRIPTWRITER',
        color: '#2C4B5E',
        status: 'online',
        activeSection: null,
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      },
      {
        peerId: 'rev-1',
        displayName: 'ReviewerD',
        role: 'REVIEWER',
        color: '#9E2A2B',
        status: 'online',
        activeSection: null,
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      },
      {
        peerId: 'view-1',
        displayName: 'ViewerE',
        role: 'VIEWER',
        color: '#5A4A78',
        status: 'online',
        activeSection: null,
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    comments: [],
    activity: [],
    fieldRevisions: {},
    appliedOpIds: [],
    lastSyncedAt: now,
  };
}

test('RBAC strictly enforces permissions across all five roles and host edit lock', () => {
  assert.equal(canPerformAction('HOST', 'admin', true).allowed, true);
  assert.equal(canPerformAction('EDITOR', 'scenes', false).allowed, true);
  assert.equal(canPerformAction('EDITOR', 'scenes', true).allowed, false);
  assert.equal(canPerformAction('EDITOR', 'admin', false).allowed, false);
  assert.equal(canPerformAction('SCRIPTWRITER', 'hooks', false).allowed, true);
  assert.equal(canPerformAction('SCRIPTWRITER', 'script', false).allowed, true);
  assert.equal(canPerformAction('SCRIPTWRITER', 'scenes', false).allowed, false);
  assert.equal(canPerformAction('REVIEWER', 'comment', true).allowed, true);
  assert.equal(canPerformAction('REVIEWER', 'script', false).allowed, false);
  assert.equal(canPerformAction('VIEWER', 'comment', false).allowed, false);
  assert.equal(canPerformAction('VIEWER', 'meta', false).allowed, false);
});

test('host-authoritative reducer enforces role restrictions and opId idempotency', () => {
  const initial = makeRoomState();
  const sceneId = initial.project.scenes[0].id;

  // Viewer attempt must be rejected
  const viewerOp: SyncOperation = {
    opId: 'op-v1',
    actorId: 'view-1',
    actorName: 'ViewerE',
    category: 'script',
    fieldKey: `scene:${sceneId}:narration`,
    baseRevision: 1,
    timestamp: Date.now(),
    payload: { type: 'scene:update', sceneId, patch: { narrationText: 'Unauthorized' } },
  };
  const vRes = applyAuthoritativeOperation(initial, viewerOp);
  assert.equal(vRes.accepted, false);

  // Scriptwriter editing narration succeeds; editing duration/visual fails
  const swOk: SyncOperation = {
    opId: 'op-sw1',
    actorId: 'sw-1',
    actorName: 'WriterC',
    category: 'script',
    fieldKey: `scene:${sceneId}:narration`,
    baseRevision: 1,
    timestamp: Date.now(),
    payload: { type: 'scene:update', sceneId, patch: { narrationText: 'Polished opening line.' } },
  };
  const r1 = applyAuthoritativeOperation(initial, swOk);
  assert.equal(r1.accepted, true);
  assert.equal(r1.nextState.revision, 2);
  assert.equal(r1.nextState.project.scenes[0].narrationText, 'Polished opening line.');

  // Duplicate opId is ignored cleanly (idempotent)
  const rDup = applyAuthoritativeOperation(r1.nextState, swOk);
  assert.equal(rDup.duplicate, true);
  assert.equal(rDup.nextState.revision, 2);

  // Scriptwriter attempting to alter duration is blocked
  const swBad: SyncOperation = {
    opId: 'op-sw2',
    actorId: 'sw-1',
    actorName: 'WriterC',
    category: 'script',
    fieldKey: `scene:${sceneId}:duration`,
    baseRevision: 2,
    timestamp: Date.now(),
    payload: { type: 'scene:update', sceneId, patch: { durationSec: 9.5 } },
  };
  const rBad = applyAuthoritativeOperation(r1.nextState, swBad);
  assert.equal(rBad.accepted, false);
});

test('concurrent collision on same field gives Host priority within collision window and reports conflict', () => {
  const initial = makeRoomState();
  const now = Date.now();

  // Host updates project title -> rev 2
  const hostEdit: SyncOperation = {
    opId: 'op-host-title',
    actorId: 'host-1',
    actorName: 'HostA',
    category: 'meta',
    fieldKey: 'meta.title',
    baseRevision: 1,
    timestamp: now,
    payload: { type: 'meta:update', patch: { title: 'Host Authoritative Title' } },
  };
  const afterHost = applyAuthoritativeOperation(initial, hostEdit);
  assert.equal(afterHost.accepted, true);

  // Editor submits stale edit based on rev 1 within 1 second -> Host priority preserves Host title and emits conflict notice
  const staleEditor: SyncOperation = {
    opId: 'op-ed-stale',
    actorId: 'ed-1',
    actorName: 'EditorB',
    category: 'meta',
    fieldKey: 'meta.title',
    baseRevision: 1,
    timestamp: now + 500,
    payload: { type: 'meta:update', patch: { title: 'Stale Editor Title' } },
  };
  const afterConflict = applyAuthoritativeOperation(afterHost.nextState, staleEditor);
  assert.equal(afterConflict.accepted, false);
  assert.equal(afterConflict.conflict?.resolution, 'host-priority');
  assert.equal(afterConflict.nextState.project.meta.title, 'Host Authoritative Title');
});

test('serverless signalling round-trips Offer and Answer packets including URL extraction', () => {
  const offer: HostOfferSignal = {
    v: 1,
    kind: 'offer',
    roomId: 'ALCH-99AA22',
    roomName: 'Monday Vocab Sprint',
    inviteId: 'inv-123',
    hostName: 'Shanmugapriyan',
    sdp: 'v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\n',
  };
  const encodedOffer = encodeSignalPacket(offer);
  assert.ok(encodedOffer.startsWith('LM-OFFER:'));
  assert.deepEqual(decodeSignalPacket(encodedOffer), offer);
  assert.deepEqual(
    decodeSignalPacket(`https://example.com/?invite=${encodeURIComponent(encodedOffer)}`),
    offer
  );

  const answer: GuestAnswerSignal = {
    v: 1,
    kind: 'answer',
    roomId: 'ALCH-99AA22',
    inviteId: 'inv-123',
    peerId: 'guest-abc',
    displayName: 'Rajalakshmi',
    sdp: 'v=0\r\no=- 67890 2 IN IP4 127.0.0.1\r\n',
  };
  const encodedAnswer = encodeSignalPacket(answer);
  assert.ok(encodedAnswer.startsWith('LM-ANSWER:'));
  assert.deepEqual(decodeSignalPacket(encodedAnswer), answer);
});
