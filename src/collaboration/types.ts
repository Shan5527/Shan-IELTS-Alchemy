import type { AudioSettings } from '../types/content';
import type {
  CreativeDirection,
  ProjectMeta,
  SeriesContentMap,
  StudioProject,
  StudioScene,
  WeekdayId,
} from '../weekdaySeries/types';

export type CollaboratorRole =
  | 'HOST'
  | 'EDITOR'
  | 'SCRIPTWRITER'
  | 'REVIEWER'
  | 'VIEWER';

export type MutationCategory =
  | 'meta'
  | 'series'
  | 'creative'
  | 'hooks'
  | 'script'
  | 'scenes'
  | 'audio'
  | 'comment'
  | 'admin';

export type PeerConnectionStatus =
  | 'connecting'
  | 'online'
  | 'reconnecting'
  | 'offline';

export interface Participant {
  peerId: string;
  displayName: string;
  role: CollaboratorRole;
  color: string;
  status: PeerConnectionStatus;
  activeSection: string | null;
  activeField: string | null;
  joinedAt: number;
  lastSeenAt: number;
}

export interface ReviewComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: CollaboratorRole;
  targetSceneId?: string;
  text: string;
  status: 'open' | 'approved' | 'resolved';
  createdAt: number;
}

export interface ActivityItem {
  id: string;
  actorName: string;
  actorRole: CollaboratorRole;
  summary: string;
  timestamp: number;
  kind: 'edit' | 'join' | 'leave' | 'role' | 'conflict' | 'system' | 'comment';
}

export interface ConflictNotice {
  id: string;
  fieldKey: string;
  actorName: string;
  previousActorName: string;
  resolution: 'host-priority' | 'latest-revision';
  message: string;
  timestamp: number;
}

export type SyncOperationPayload =
  | { type: 'meta:update'; patch: Partial<ProjectMeta> }
  | { type: 'series:switch'; seriesId: WeekdayId; resetProject: StudioProject }
  | {
      type: 'seriesData:update';
      seriesId: WeekdayId;
      patch: Partial<SeriesContentMap[WeekdayId]>;
      regeneratedScenes?: StudioScene[];
    }
  | { type: 'creative:update'; patch: Partial<CreativeDirection> }
  | { type: 'hooks:update'; hooks: StudioProject['hooks']; openingScenePatch?: Partial<StudioScene> }
  | { type: 'scenes:replace'; scenes: StudioScene[] }
  | { type: 'scene:update'; sceneId: string; patch: Partial<StudioScene> }
  | { type: 'scene:add'; scene: StudioScene }
  | { type: 'scene:delete'; sceneId: string }
  | { type: 'scene:reorder'; fromIndex: number; toIndex: number }
  | { type: 'audio:update'; patch: Partial<AudioSettings> }
  | { type: 'comment:add'; comment: ReviewComment }
  | { type: 'comment:status'; commentId: string; status: ReviewComment['status'] };

export interface SyncOperation {
  opId: string;
  actorId: string;
  actorName: string;
  category: MutationCategory;
  fieldKey: string;
  baseRevision: number;
  timestamp: number;
  payload: SyncOperationPayload;
}

export interface FieldRevisionRecord {
  revision: number;
  actorId: string;
  actorName: string;
  actorRole: CollaboratorRole;
  timestamp: number;
}

export interface AuthoritativeRoomState {
  roomId: string;
  roomName: string;
  hostPeerId: string;
  revision: number;
  editingLocked: boolean;
  project: StudioProject;
  participants: Participant[];
  comments: ReviewComment[];
  activity: ActivityItem[];
  fieldRevisions: Record<string, FieldRevisionRecord>;
  appliedOpIds: string[];
  lastSyncedAt: number;
}

export type SessionMode = 'solo' | 'host' | 'guest';

export type HostConnectionHealth =
  | 'idle'
  | 'connected'
  | 'reconnecting'
  | 'closed';

export type WireMessage =
  | {
      kind: 'hello';
      peerId: string;
      displayName: string;
    }
  | {
      kind: 'state:snapshot';
      state: AuthoritativeRoomState;
      yourRole: CollaboratorRole;
    }
  | {
      kind: 'op:propose';
      op: SyncOperation;
    }
  | {
      kind: 'op:commit';
      revision: number;
      op: SyncOperation;
      project: StudioProject;
      comments: ReviewComment[];
      activity: ActivityItem;
      conflict?: ConflictNotice;
      fieldRevisions: Record<string, FieldRevisionRecord>;
      syncedAt: number;
    }
  | {
      kind: 'op:rejected';
      opId: string;
      reason: string;
      currentRevision: number;
    }
  | {
      kind: 'presence:update';
      peerId: string;
      activeSection: string | null;
      activeField: string | null;
    }
  | {
      kind: 'participants:update';
      participants: Participant[];
      editingLocked: boolean;
      roomName: string;
      activity?: ActivityItem;
    }
  | {
      kind: 'session:ended';
      reason: string;
    }
  | {
      kind: 'peer:kicked';
      reason: string;
    }
  | {
      kind: 'ping';
      ts: number;
    }
  | {
      kind: 'pong';
      ts: number;
    };
