import type { StudioProject, StudioScene } from '../weekdaySeries/types';
import { canPerformAction } from './permissionManager';
import type {
  ActivityItem,
  AuthoritativeRoomState,
  CollaboratorRole,
  ConflictNotice,
  SyncOperation,
} from './types';

export interface OperationApplyResult {
  accepted: boolean;
  duplicate?: boolean;
  reason?: string;
  nextState: AuthoritativeRoomState;
  activityItem?: ActivityItem;
  conflict?: ConflictNotice;
}

const HOST_PRIORITY_WINDOW_MS = 6000;

function cloneScenes(scenes: StudioScene[]): StudioScene[] {
  return scenes.map((s) => ({ ...s }));
}

function summarizeOperation(op: SyncOperation): string {
  switch (op.payload.type) {
    case 'meta:update':
      return 'updated project details';
    case 'series:switch':
      return `switched weekday series to ${op.payload.seriesId.toUpperCase()}`;
    case 'seriesData:update':
      return `edited ${op.payload.seriesId} content fields`;
    case 'creative:update':
      return 'adjusted creative direction settings';
    case 'hooks:update':
      return 'updated opening hook selection';
    case 'scenes:replace':
      return 'rebuilt scene sequence';
    case 'scene:update':
      return 'edited a scene';
    case 'scene:add':
      return `added scene "${op.payload.scene.title}"`;
    case 'scene:delete':
      return 'removed a scene';
    case 'scene:reorder':
      return `reordered scene ${op.payload.fromIndex + 1} → ${op.payload.toIndex + 1}`;
    case 'audio:update':
      return 'updated narration or music controls';
    case 'comment:add':
      return 'added a review comment';
    case 'comment:status':
      return `marked a comment as ${op.payload.status}`;
  }
}

/**
 * Host-authoritative pure reducer that validates role permissions,
 * prevents duplicate operations (idempotency), detects concurrent field edits,
 * enforces Host conflict priority when simultaneous edits collide, and
 * advances the monotonic revision counter.
 */
export function applyAuthoritativeOperation(
  state: AuthoritativeRoomState,
  op: SyncOperation
): OperationApplyResult {
  // 1. Idempotency check
  if (state.appliedOpIds.includes(op.opId)) {
    return {
      accepted: true,
      duplicate: true,
      nextState: state,
    };
  }

  // 2. Look up authoritative participant & role
  const participant = state.participants.find((p) => p.peerId === op.actorId);
  const actorRole: CollaboratorRole =
    op.actorId === state.hostPeerId
      ? 'HOST'
      : participant?.role ?? 'VIEWER';

  const perm = canPerformAction(actorRole, op.category, state.editingLocked);
  if (!perm.allowed) {
    return {
      accepted: false,
      reason: perm.reason || 'Permission denied.',
      nextState: state,
    };
  }

  // 3. Scriptwriter safety guard: cannot alter structural visual/transition fields on scene:update
  if (actorRole === 'SCRIPTWRITER' && op.payload.type === 'scene:update') {
    const allowedKeys = new Set([
      'title',
      'kicker',
      'headline',
      'subtext',
      'secondaryText',
      'highlightPhrase',
      'narrationText',
      'subtitleText',
    ]);
    const disallowed = Object.keys(op.payload.patch).filter((k) => !allowedKeys.has(k));
    if (disallowed.length > 0) {
      return {
        accepted: false,
        reason: 'Scriptwriters can only edit script, headline, narration, and subtitle fields.',
        nextState: state,
      };
    }
  }

  // 4. Conflict detection on concurrent edits to the same fieldKey
  const prevField = state.fieldRevisions[op.fieldKey];
  let conflict: ConflictNotice | undefined;

  const isConcurrentCollision =
    prevField &&
    prevField.actorId !== op.actorId &&
    op.baseRevision < prevField.revision;

  if (isConcurrentCollision) {
    const withinHostWindow =
      prevField.actorRole === 'HOST' &&
      actorRole !== 'HOST' &&
      Math.abs(op.timestamp - prevField.timestamp) <= HOST_PRIORITY_WINDOW_MS;

    if (withinHostWindow) {
      // Host authority wins on rapid direct collision so Host edits are never overwritten silently
      conflict = {
        id: `conf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fieldKey: op.fieldKey,
        actorName: op.actorName,
        previousActorName: prevField.actorName,
        resolution: 'host-priority',
        message: `Conflict on "${op.fieldKey}": kept Host (${prevField.actorName}) recent edit over stale change from ${op.actorName}.`,
        timestamp: Date.now(),
      };
      const conflictActivity: ActivityItem = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actorName: op.actorName,
        actorRole,
        summary: conflict.message,
        timestamp: Date.now(),
        kind: 'conflict',
      };
      return {
        accepted: false,
        reason: conflict.message,
        conflict,
        activityItem: conflictActivity,
        nextState: {
          ...state,
          activity: [conflictActivity, ...state.activity].slice(0, 40),
        },
      };
    }

    // Otherwise resolve by latest revision while surfacing explicit conflict notice to all peers
    conflict = {
      id: `conf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fieldKey: op.fieldKey,
      actorName: op.actorName,
      previousActorName: prevField.actorName,
      resolution: 'latest-revision',
      message: `Simultaneous edit on "${op.fieldKey}": ${op.actorName} updated field previously edited by ${prevField.actorName}.`,
      timestamp: Date.now(),
    };
  }

  // 5. Apply mutation cleanly to a cloned StudioProject
  let nextProject: StudioProject = {
    ...state.project,
    meta: { ...state.project.meta },
    creative: { ...state.project.creative },
    seriesData: {
      monday: { ...state.project.seriesData.monday },
      tuesday: { ...state.project.seriesData.tuesday },
      wednesday: { ...state.project.seriesData.wednesday },
      thursday: { ...state.project.seriesData.thursday },
      friday: { ...state.project.seriesData.friday },
    },
    hooks: {
      ...state.project.hooks,
      options: [...state.project.hooks.options],
      savedHooks: [...state.project.hooks.savedHooks],
    },
    scenes: cloneScenes(state.project.scenes),
    audioSettings: { ...state.project.audioSettings },
    updatedAt: Date.now(),
  };

  let nextComments = [...state.comments];

  const payload = op.payload;
  switch (payload.type) {
    case 'meta:update':
      nextProject.meta = { ...nextProject.meta, ...payload.patch };
      break;
    case 'series:switch':
      nextProject = {
        ...payload.resetProject,
        updatedAt: Date.now(),
      };
      break;
    case 'seriesData:update': {
      const sid = payload.seriesId;
      nextProject.seriesData = {
        ...nextProject.seriesData,
        [sid]: {
          ...nextProject.seriesData[sid],
          ...payload.patch,
        },
      };
      if (payload.regeneratedScenes) {
        nextProject.scenes = cloneScenes(payload.regeneratedScenes);
      }
      break;
    }
    case 'creative:update':
      nextProject.creative = { ...nextProject.creative, ...payload.patch };
      break;
    case 'hooks:update':
      nextProject.hooks = {
        ...payload.hooks,
        options: [...payload.hooks.options],
        savedHooks: [...payload.hooks.savedHooks],
      };
      if (payload.openingScenePatch && nextProject.scenes.length > 0) {
        nextProject.scenes[0] = {
          ...nextProject.scenes[0],
          ...payload.openingScenePatch,
        };
      }
      break;
    case 'scenes:replace':
      nextProject.scenes = cloneScenes(payload.scenes);
      break;
    case 'scene:update': {
      const targetId = payload.sceneId;
      const idx = nextProject.scenes.findIndex((s) => s.id === targetId);
      if (idx !== -1) {
        nextProject.scenes[idx] = {
          ...nextProject.scenes[idx],
          ...payload.patch,
        };
      }
      break;
    }
    case 'scene:add': {
      const newScene = payload.scene;
      if (!nextProject.scenes.some((s) => s.id === newScene.id)) {
        nextProject.scenes.push({ ...newScene });
      }
      break;
    }
    case 'scene:delete': {
      const deleteId = payload.sceneId;
      if (nextProject.scenes.length > 1) {
        nextProject.scenes = nextProject.scenes.filter((s) => s.id !== deleteId);
      }
      break;
    }
    case 'scene:reorder': {
      const { fromIndex, toIndex } = payload;
      if (
        fromIndex >= 0 &&
        fromIndex < nextProject.scenes.length &&
        toIndex >= 0 &&
        toIndex < nextProject.scenes.length &&
        fromIndex !== toIndex
      ) {
        const [moved] = nextProject.scenes.splice(fromIndex, 1);
        nextProject.scenes.splice(toIndex, 0, moved);
      }
      break;
    }
    case 'audio:update':
      nextProject.audioSettings = {
        ...nextProject.audioSettings,
        ...payload.patch,
      };
      break;
    case 'comment:add': {
      const newComment = payload.comment;
      if (!nextComments.some((c) => c.id === newComment.id)) {
        nextComments = [newComment, ...nextComments];
      }
      break;
    }
    case 'comment:status': {
      const targetCommentId = payload.commentId;
      const nextStatus = payload.status;
      nextComments = nextComments.map((c) =>
        c.id === targetCommentId ? { ...c, status: nextStatus } : c
      );
      break;
    }
  }

  const nextRevision = state.revision + 1;
  const now = Date.now();
  const activityItem: ActivityItem = {
    id: `act-${now}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: op.actorName,
    actorRole,
    summary: summarizeOperation(op),
    timestamp: now,
    kind: op.payload.type.startsWith('comment:') ? 'comment' : 'edit',
  };

  const nextFieldRevisions = {
    ...state.fieldRevisions,
    [op.fieldKey]: {
      revision: nextRevision,
      actorId: op.actorId,
      actorName: op.actorName,
      actorRole,
      timestamp: now,
    },
  };

  const nextAppliedOpIds = [...state.appliedOpIds.slice(-199), op.opId];

  return {
    accepted: true,
    conflict,
    activityItem,
    nextState: {
      ...state,
      revision: nextRevision,
      project: nextProject,
      comments: nextComments,
      activity: [activityItem, ...state.activity].slice(0, 40),
      fieldRevisions: nextFieldRevisions,
      appliedOpIds: nextAppliedOpIds,
      lastSyncedAt: now,
    },
  };
}
