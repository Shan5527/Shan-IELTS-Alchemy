import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StudioProject } from '../weekdaySeries/types';
import { canPerformAction } from './permissionManager';
import {
  clearTempSessionSnapshot,
  exportProjectLocalBackup,
  saveTempSessionSnapshot,
} from './sessionStorage';
import {
  decodeSignalPacket,
  generatePeerId,
  generateRoomId,
  type HostOfferSignal,
} from './signalling';
import { applyAuthoritativeOperation } from './synchronization';
import type {
  ActivityItem,
  AuthoritativeRoomState,
  CollaboratorRole,
  ConflictNotice,
  HostConnectionHealth,
  MutationCategory,
  Participant,
  PeerConnectionStatus,
  ReviewComment,
  SessionMode,
  SyncOperation,
  SyncOperationPayload,
  WireMessage,
} from './types';
import {
  GuestPeerClient,
  HostPeerHub,
  type PendingInviteSlot,
} from './webrtcManager';

const PARTICIPANT_COLORS = [
  '#2E5A44',
  '#A96B1A',
  '#2C4B5E',
  '#9E2A2B',
  '#5A4A78',
  '#3A6B5C',
];

export interface CollaborationController {
  mode: SessionMode;
  roomId: string | null;
  roomName: string;
  localPeerId: string;
  localDisplayName: string;
  localRole: CollaboratorRole;
  revision: number;
  editingLocked: boolean;
  connectionHealth: HostConnectionHealth;
  lastSyncedAt: number | null;
  participants: Participant[];
  comments: ReviewComment[];
  activity: ActivityItem[];
  conflicts: ConflictNotice[];
  pendingInvites: PendingInviteSlot[];
  sessionEndedBanner: string | null;
  errorMessage: string | null;
  pendingGuestAnswerCode: string | null;
  parsedIncomingOffer: HostOfferSignal | null;
  // Permissions helpers
  canMutate: (category: MutationCategory) => boolean;
  // Host lifecycle
  createRoom: (hostDisplayName: string, roomName: string, currentProject: StudioProject) => Promise<void>;
  generateAdditionalInvite: () => Promise<PendingInviteSlot | null>;
  acceptCollaboratorAnswer: (answerCode: string) => Promise<void>;
  renameRoom: (nextName: string) => void;
  assignParticipantRole: (peerId: string, nextRole: CollaboratorRole) => void;
  removeParticipant: (peerId: string) => void;
  toggleEditingLock: () => void;
  endSessionAsHost: () => Promise<void>;
  // Guest lifecycle
  inspectOfferCode: (rawOfferCode: string) => HostOfferSignal;
  joinWithOfferCode: (rawOfferCode: string, displayName: string) => Promise<string>;
  leaveSessionAsGuest: () => Promise<void>;
  // Shared editing & presence
  dispatchOperation: (
    category: MutationCategory,
    fieldKey: string,
    payload: SyncOperationPayload
  ) => { allowed: boolean; reason?: string };
  updatePresence: (activeSection: string | null, activeField: string | null) => void;
  addReviewComment: (text: string, targetSceneId?: string) => void;
  setCommentStatus: (commentId: string, status: ReviewComment['status']) => void;
  dismissConflict: (conflictId: string) => void;
  dismissSessionEndedBanner: () => void;
  clearError: () => void;
  downloadLocalProjectCopy: (project: StudioProject) => void;
}

export function useCollaboration(
  project: StudioProject,
  onApplySyncedProject: (nextProject: StudioProject) => void
): CollaborationController {
  const [mode, setMode] = useState<SessionMode>('solo');
  const [roomState, setRoomState] = useState<AuthoritativeRoomState | null>(null);
  const [localPeerId, setLocalPeerId] = useState<string>(() => generatePeerId('local'));
  const [localDisplayName, setLocalDisplayName] = useState<string>('Studio Host');
  const [localRole, setLocalRole] = useState<CollaboratorRole>('HOST');
  const [connectionHealth, setConnectionHealth] = useState<HostConnectionHealth>('idle');
  const [conflicts, setConflicts] = useState<ConflictNotice[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteSlot[]>([]);
  const [sessionEndedBanner, setSessionEndedBanner] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingGuestAnswerCode, setPendingGuestAnswerCode] = useState<string | null>(null);
  const [parsedIncomingOffer, setParsedIncomingOffer] = useState<HostOfferSignal | null>(null);

  const hostHubRef = useRef<HostPeerHub | null>(null);
  const guestClientRef = useRef<GuestPeerClient | null>(null);
  const roomStateRef = useRef<AuthoritativeRoomState | null>(null);
  roomStateRef.current = roomState;

  const projectRef = useRef<StudioProject>(project);
  projectRef.current = project;

  const onApplyRef = useRef(onApplySyncedProject);
  onApplyRef.current = onApplySyncedProject;

  // Detect ?invite= query parameter on mount for direct invitation link opening
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('invite');
    if (invite) {
      try {
        const decoded = decodeSignalPacket(invite);
        if (decoded.kind === 'offer') {
          setParsedIncomingOffer(decoded);
        }
      } catch {
        // Ignore malformed URL invite param
      }
    }
  }, []);

  // Cleanup connections on page unmount
  useEffect(() => {
    return () => {
      hostHubRef.current?.endSession('Host closed the browser tab.');
      guestClientRef.current?.close();
    };
  }, []);

  // Save temporary IndexedDB recovery snapshot while session is active
  useEffect(() => {
    if (mode === 'solo' || !roomState) return;
    void saveTempSessionSnapshot({
      roomId: roomState.roomId,
      roomName: roomState.roomName,
      role: mode,
      revision: roomState.revision,
      project: roomState.project,
      savedAt: Date.now(),
    });
  }, [mode, roomState]);

  const broadcastParticipants = useCallback(
    (state: AuthoritativeRoomState, activity?: ActivityItem) => {
      hostHubRef.current?.broadcast({
        kind: 'participants:update',
        participants: state.participants,
        editingLocked: state.editingLocked,
        roomName: state.roomName,
        activity,
      });
    },
    []
  );

  // Host handles incoming messages from connected collaborators
  const handleHostIncomingMessage = useCallback(
    (peerId: string, msg: WireMessage) => {
      const current = roomStateRef.current;
      if (!current) return;

      if (msg.kind === 'op:propose') {
        const result = applyAuthoritativeOperation(current, msg.op);
        if (!result.accepted) {
          if (result.conflict) {
            setConflicts((prev) => [result.conflict!, ...prev].slice(0, 8));
            setRoomState(result.nextState);
          }
          hostHubRef.current?.sendToPeer(peerId, {
            kind: 'op:rejected',
            opId: msg.op.opId,
            reason: result.reason || 'Operation rejected by Host.',
            currentRevision: current.revision,
          });
          return;
        }
        if (result.duplicate) return;

        setRoomState(result.nextState);
        onApplyRef.current(result.nextState.project);
        if (result.conflict) {
          setConflicts((prev) => [result.conflict!, ...prev].slice(0, 8));
        }

        hostHubRef.current?.broadcast({
          kind: 'op:commit',
          revision: result.nextState.revision,
          op: msg.op,
          project: result.nextState.project,
          comments: result.nextState.comments,
          activity: result.activityItem!,
          conflict: result.conflict,
          fieldRevisions: result.nextState.fieldRevisions,
          syncedAt: result.nextState.lastSyncedAt,
        });
      } else if (msg.kind === 'presence:update') {
        const nextParticipants = current.participants.map((p) =>
          p.peerId === peerId
            ? {
                ...p,
                activeSection: msg.activeSection,
                activeField: msg.activeField,
                lastSeenAt: Date.now(),
              }
            : p
        );
        const nextState: AuthoritativeRoomState = {
          ...current,
          participants: nextParticipants,
        };
        setRoomState(nextState);
        broadcastParticipants(nextState);
      }
    },
    [broadcastParticipants]
  );

  const createRoom = useCallback(
    async (hostName: string, roomName: string, currentProject: StudioProject) => {
      setErrorMessage(null);
      setSessionEndedBanner(null);

      const cleanHost = hostName.trim() || 'Studio Host';
      const cleanRoom = roomName.trim() || `${currentProject.meta.title} Session`;
      const roomId = generateRoomId();
      const hostPeerId = generatePeerId('host');
      const now = Date.now();

      const hostParticipant: Participant = {
        peerId: hostPeerId,
        displayName: cleanHost,
        role: 'HOST',
        color: PARTICIPANT_COLORS[0],
        status: 'online',
        activeSection: 'workspace',
        activeField: null,
        joinedAt: now,
        lastSeenAt: now,
      };

      const initActivity: ActivityItem = {
        id: `act-init-${now}`,
        actorName: cleanHost,
        actorRole: 'HOST',
        summary: `created temporary room "${cleanRoom}" (${roomId})`,
        timestamp: now,
        kind: 'system',
      };

      const initialState: AuthoritativeRoomState = {
        roomId,
        roomName: cleanRoom,
        hostPeerId,
        revision: 1,
        editingLocked: false,
        project: currentProject,
        participants: [hostParticipant],
        comments: [],
        activity: [initActivity],
        fieldRevisions: {},
        appliedOpIds: [],
        lastSyncedAt: now,
      };

      const hub = new HostPeerHub(roomId, cleanRoom, cleanHost, {
        onPeerConnected: (peerId, displayName) => {
          const st = roomStateRef.current;
          if (!st) return;
          const exists = st.participants.find((p) => p.peerId === peerId);
          const assignedRole: CollaboratorRole = exists?.role ?? 'EDITOR';
          const color =
            exists?.color ??
            PARTICIPANT_COLORS[st.participants.length % PARTICIPANT_COLORS.length];

          const nextParticipants: Participant[] = exists
            ? st.participants.map((p) =>
                p.peerId === peerId
                  ? { ...p, status: 'online', displayName, lastSeenAt: Date.now() }
                  : p
              )
            : [
                ...st.participants,
                {
                  peerId,
                  displayName,
                  role: assignedRole,
                  color,
                  status: 'online',
                  activeSection: 'workspace',
                  activeField: null,
                  joinedAt: Date.now(),
                  lastSeenAt: Date.now(),
                },
              ];

          const joinAct: ActivityItem = {
            id: `act-join-${Date.now()}-${peerId.slice(-4)}`,
            actorName: displayName,
            actorRole: assignedRole,
            summary: `joined the room as ${assignedRole}`,
            timestamp: Date.now(),
            kind: 'join',
          };

          const updated: AuthoritativeRoomState = {
            ...st,
            participants: nextParticipants,
            activity: [joinAct, ...st.activity].slice(0, 40),
            lastSyncedAt: Date.now(),
          };
          setRoomState(updated);
          setPendingInvites((prev) =>
            prev.map((inv) =>
              inv.peerId === peerId ? { ...inv, status: 'connected' } : inv
            )
          );

          // Send full authoritative snapshot to the newly connected peer
          hub.sendToPeer(peerId, {
            kind: 'state:snapshot',
            state: updated,
            yourRole: assignedRole,
          });
          // Notify other connected peers of updated participant roster
          hub.broadcast(
            {
              kind: 'participants:update',
              participants: updated.participants,
              editingLocked: updated.editingLocked,
              roomName: updated.roomName,
              activity: joinAct,
            },
            peerId
          );
        },
        onPeerStatusChange: (peerId: string, status: PeerConnectionStatus) => {
          const st = roomStateRef.current;
          if (!st) return;
          const updated: AuthoritativeRoomState = {
            ...st,
            participants: st.participants.map((p) =>
              p.peerId === peerId ? { ...p, status, lastSeenAt: Date.now() } : p
            ),
          };
          setRoomState(updated);
          broadcastParticipants(updated);
        },
        onPeerDisconnected: (peerId: string) => {
          const st = roomStateRef.current;
          if (!st) return;
          const leaving = st.participants.find((p) => p.peerId === peerId);
          const leaveAct: ActivityItem = {
            id: `act-leave-${Date.now()}-${peerId.slice(-4)}`,
            actorName: leaving?.displayName ?? 'Collaborator',
            actorRole: leaving?.role ?? 'VIEWER',
            summary: 'disconnected from the session',
            timestamp: Date.now(),
            kind: 'leave',
          };
          const updated: AuthoritativeRoomState = {
            ...st,
            participants: st.participants.map((p) =>
              p.peerId === peerId ? { ...p, status: 'offline' } : p
            ),
            activity: [leaveAct, ...st.activity].slice(0, 40),
          };
          setRoomState(updated);
          broadcastParticipants(updated, leaveAct);
        },
        onMessage: handleHostIncomingMessage,
      });

      hostHubRef.current = hub;
      setLocalPeerId(hostPeerId);
      setLocalDisplayName(cleanHost);
      setLocalRole('HOST');
      setRoomState(initialState);
      setMode('host');
      setConnectionHealth('connected');

      // Immediately generate the first peer invitation slot
      const firstInvite = await hub.createInviteOffer();
      setPendingInvites([firstInvite]);
    },
    [broadcastParticipants, handleHostIncomingMessage]
  );

  const generateAdditionalInvite = useCallback(async (): Promise<PendingInviteSlot | null> => {
    setErrorMessage(null);
    const hub = hostHubRef.current;
    if (!hub) return null;
    try {
      const slot = await hub.createInviteOffer();
      setPendingInvites((prev) => [slot, ...prev]);
      return slot;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to create another invitation slot.'
      );
      return null;
    }
  }, []);

  const acceptCollaboratorAnswer = useCallback(async (answerCode: string) => {
    setErrorMessage(null);
    const hub = hostHubRef.current;
    if (!hub) {
      throw new Error('No active host room.');
    }
    const { peerId, displayName, inviteId } = await hub.acceptJoinerAnswer(answerCode);
    setPendingInvites((prev) =>
      prev.map((slot) =>
        slot.inviteId === inviteId
          ? { ...slot, status: 'connecting', peerId, displayName }
          : slot
      )
    );
  }, []);

  const renameRoom = useCallback(
    (nextName: string) => {
      if (mode !== 'host' || !roomStateRef.current) return;
      const clean = nextName.trim();
      if (!clean) return;
      hostHubRef.current?.setRoomName(clean);
      const updated: AuthoritativeRoomState = {
        ...roomStateRef.current,
        roomName: clean,
      };
      setRoomState(updated);
      broadcastParticipants(updated);
    },
    [broadcastParticipants, mode]
  );

  const assignParticipantRole = useCallback(
    (peerId: string, nextRole: CollaboratorRole) => {
      if (mode !== 'host' || !roomStateRef.current) return;
      if (peerId === roomStateRef.current.hostPeerId) return;
      const target = roomStateRef.current.participants.find((p) => p.peerId === peerId);
      if (!target) return;

      const roleAct: ActivityItem = {
        id: `act-role-${Date.now()}`,
        actorName: localDisplayName,
        actorRole: 'HOST',
        summary: `changed ${target.displayName}'s role to ${nextRole}`,
        timestamp: Date.now(),
        kind: 'role',
      };

      const updated: AuthoritativeRoomState = {
        ...roomStateRef.current,
        participants: roomStateRef.current.participants.map((p) =>
          p.peerId === peerId ? { ...p, role: nextRole } : p
        ),
        activity: [roleAct, ...roomStateRef.current.activity].slice(0, 40),
      };
      setRoomState(updated);
      // Push updated snapshot to target so their role switches immediately
      hostHubRef.current?.sendToPeer(peerId, {
        kind: 'state:snapshot',
        state: updated,
        yourRole: nextRole,
      });
      broadcastParticipants(updated, roleAct);
    },
    [broadcastParticipants, localDisplayName, mode]
  );

  const removeParticipant = useCallback(
    (peerId: string) => {
      if (mode !== 'host' || !roomStateRef.current) return;
      if (peerId === roomStateRef.current.hostPeerId) return;
      const target = roomStateRef.current.participants.find((p) => p.peerId === peerId);
      hostHubRef.current?.kickPeer(peerId, 'The Host removed you from this room.');

      const act: ActivityItem = {
        id: `act-kick-${Date.now()}`,
        actorName: localDisplayName,
        actorRole: 'HOST',
        summary: `removed ${target?.displayName ?? 'participant'} from the room`,
        timestamp: Date.now(),
        kind: 'leave',
      };
      const updated: AuthoritativeRoomState = {
        ...roomStateRef.current,
        participants: roomStateRef.current.participants.filter(
          (p) => p.peerId !== peerId
        ),
        activity: [act, ...roomStateRef.current.activity].slice(0, 40),
      };
      setRoomState(updated);
      broadcastParticipants(updated, act);
    },
    [broadcastParticipants, localDisplayName, mode]
  );

  const toggleEditingLock = useCallback(() => {
    if (mode !== 'host' || !roomStateRef.current) return;
    const nextLocked = !roomStateRef.current.editingLocked;
    const act: ActivityItem = {
      id: `act-lock-${Date.now()}`,
      actorName: localDisplayName,
      actorRole: 'HOST',
      summary: nextLocked
        ? 'temporarily locked editing for review/export'
        : 'unlocked collaborative editing',
      timestamp: Date.now(),
      kind: 'system',
    };
    const updated: AuthoritativeRoomState = {
      ...roomStateRef.current,
      editingLocked: nextLocked,
      activity: [act, ...roomStateRef.current.activity].slice(0, 40),
    };
    setRoomState(updated);
    broadcastParticipants(updated, act);
  }, [broadcastParticipants, localDisplayName, mode]);

  const endSessionAsHost = useCallback(async () => {
    const rid = roomStateRef.current?.roomId;
    hostHubRef.current?.endSession('The Host ended the collaboration session.');
    hostHubRef.current = null;
    if (rid) {
      await clearTempSessionSnapshot(rid);
    }
    setMode('solo');
    setRoomState(null);
    setPendingInvites([]);
    setConflicts([]);
    setLocalRole('HOST');
    setConnectionHealth('idle');
    setSessionEndedBanner(
      'Collaboration session ended and temporary room resources were cleared. Your current project remains open locally.'
    );
  }, []);

  const inspectOfferCode = useCallback((rawOfferCode: string): HostOfferSignal => {
    const decoded = decodeSignalPacket(rawOfferCode);
    if (decoded.kind !== 'offer') {
      throw new Error('Please paste a valid Host Invitation Code (LM-OFFER).');
    }
    setParsedIncomingOffer(decoded);
    return decoded;
  }, []);

  const joinWithOfferCode = useCallback(
    async (rawOfferCode: string, displayName: string): Promise<string> => {
      setErrorMessage(null);
      setSessionEndedBanner(null);

      const offer = inspectOfferCode(rawOfferCode);
      guestClientRef.current?.close();

      const client = new GuestPeerClient(offer, displayName, {
        onConnected: () => {
          setConnectionHealth('connected');
          setPendingGuestAnswerCode(null);
        },
        onConnectionStateChange: (st) => {
          if (st === 'connected') {
            setConnectionHealth('connected');
          } else if (st === 'reconnecting') {
            setConnectionHealth('reconnecting');
          } else if (st === 'closed') {
            setConnectionHealth('closed');
            setSessionEndedBanner(
              'Lost connection to the Host browser and reconnection timed out. Room is now closed — you can download a local copy of your work.'
            );
          }
        },
        onMessage: (msg) => {
          if (msg.kind === 'state:snapshot') {
            setRoomState(msg.state);
            setLocalRole(msg.yourRole);
            onApplyRef.current(msg.state.project);
            setConnectionHealth('connected');
          } else if (msg.kind === 'op:commit') {
            setRoomState((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                revision: msg.revision,
                project: msg.project,
                comments: msg.comments,
                activity: [msg.activity, ...prev.activity].slice(0, 40),
                fieldRevisions: msg.fieldRevisions,
                lastSyncedAt: msg.syncedAt,
              };
            });
            onApplyRef.current(msg.project);
            if (msg.conflict) {
              setConflicts((prev) => [msg.conflict!, ...prev].slice(0, 8));
            }
          } else if (msg.kind === 'op:rejected') {
            setErrorMessage(msg.reason);
          } else if (msg.kind === 'participants:update') {
            setRoomState((prev) => {
              if (!prev) return prev;
              const me = msg.participants.find((p) => p.peerId === client.peerId);
              if (me) setLocalRole(me.role);
              return {
                ...prev,
                participants: msg.participants,
                editingLocked: msg.editingLocked,
                roomName: msg.roomName,
                activity: msg.activity
                  ? [msg.activity, ...prev.activity].slice(0, 40)
                  : prev.activity,
              };
            });
          } else if (msg.kind === 'session:ended' || msg.kind === 'peer:kicked') {
            const rid = roomStateRef.current?.roomId;
            if (rid) void clearTempSessionSnapshot(rid);
            client.close();
            guestClientRef.current = null;
            setMode('solo');
            setConnectionHealth('closed');
            setLocalRole('HOST');
            setSessionEndedBanner(
              `${msg.reason} Your latest synchronized project stays open locally so you can export or back it up.`
            );
          }
        },
      });

      guestClientRef.current = client;
      setLocalPeerId(client.peerId);
      setLocalDisplayName(client.displayName);
      setLocalRole('EDITOR');
      setMode('guest');
      setConnectionHealth('idle');

      const answerCode = await client.buildAnswerCode(offer);
      setPendingGuestAnswerCode(answerCode);
      return answerCode;
    },
    [inspectOfferCode]
  );

  const leaveSessionAsGuest = useCallback(async () => {
    const rid = roomStateRef.current?.roomId;
    guestClientRef.current?.close();
    guestClientRef.current = null;
    if (rid) await clearTempSessionSnapshot(rid);
    setMode('solo');
    setRoomState(null);
    setPendingGuestAnswerCode(null);
    setLocalRole('HOST');
    setConnectionHealth('idle');
    setConflicts([]);
  }, []);

  const canMutate = useCallback(
    (category: MutationCategory): boolean => {
      if (mode === 'solo') return true;
      const locked = roomState?.editingLocked ?? false;
      return canPerformAction(localRole, category, locked).allowed;
    },
    [localRole, mode, roomState?.editingLocked]
  );

  const dispatchOperation = useCallback(
    (
      category: MutationCategory,
      fieldKey: string,
      payload: SyncOperationPayload
    ): { allowed: boolean; reason?: string } => {
      if (mode === 'solo') {
        // Solo mode: apply straight through synchronization helper for consistent state updates
        const soloState: AuthoritativeRoomState = {
          roomId: 'solo',
          roomName: 'Solo Studio',
          hostPeerId: localPeerId,
          revision: 0,
          editingLocked: false,
          project: projectRef.current,
          participants: [],
          comments: [],
          activity: [],
          fieldRevisions: {},
          appliedOpIds: [],
          lastSyncedAt: Date.now(),
        };
        const op: SyncOperation = {
          opId: `op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          actorId: localPeerId,
          actorName: localDisplayName,
          category,
          fieldKey,
          baseRevision: 0,
          timestamp: Date.now(),
          payload,
        };
        const res = applyAuthoritativeOperation(soloState, op);
        if (res.accepted) {
          onApplyRef.current(res.nextState.project);
        }
        return { allowed: true };
      }

      const current = roomStateRef.current;
      if (!current) {
        return { allowed: false, reason: 'Waiting for room synchronization…' };
      }

      const perm = canPerformAction(localRole, category, current.editingLocked);
      if (!perm.allowed) {
        setErrorMessage(perm.reason || 'You do not have permission for this edit.');
        return { allowed: false, reason: perm.reason };
      }

      const op: SyncOperation = {
        opId: `op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        actorId: localPeerId,
        actorName: localDisplayName,
        category,
        fieldKey,
        baseRevision: current.revision,
        timestamp: Date.now(),
        payload,
      };

      if (mode === 'host') {
        const res = applyAuthoritativeOperation(current, op);
        if (!res.accepted) {
          setErrorMessage(res.reason || 'Edit could not be applied.');
          return { allowed: false, reason: res.reason };
        }
        setRoomState(res.nextState);
        onApplyRef.current(res.nextState.project);
        if (res.conflict) {
          setConflicts((prev) => [res.conflict!, ...prev].slice(0, 8));
        }
        hostHubRef.current?.broadcast({
          kind: 'op:commit',
          revision: res.nextState.revision,
          op,
          project: res.nextState.project,
          comments: res.nextState.comments,
          activity: res.activityItem!,
          conflict: res.conflict,
          fieldRevisions: res.nextState.fieldRevisions,
          syncedAt: res.nextState.lastSyncedAt,
        });
        return { allowed: true };
      }

      // Guest mode: optimistic local preview + propose to Host authority
      const sent = guestClientRef.current?.send({ kind: 'op:propose', op }) ?? false;
      if (!sent) {
        const msg = 'Not currently connected to the Host browser. Change could not be synced.';
        setErrorMessage(msg);
        return { allowed: false, reason: msg };
      }

      const optimistic = applyAuthoritativeOperation(current, op);
      if (optimistic.accepted) {
        onApplyRef.current(optimistic.nextState.project);
      }
      return { allowed: true };
    },
    [localDisplayName, localPeerId, localRole, mode]
  );

  const updatePresence = useCallback(
    (activeSection: string | null, activeField: string | null) => {
      if (mode === 'solo' || !roomStateRef.current) return;
      if (mode === 'host') {
        const updated: AuthoritativeRoomState = {
          ...roomStateRef.current,
          participants: roomStateRef.current.participants.map((p) =>
            p.peerId === localPeerId
              ? { ...p, activeSection, activeField, lastSeenAt: Date.now() }
              : p
          ),
        };
        setRoomState(updated);
        broadcastParticipants(updated);
      } else {
        guestClientRef.current?.send({
          kind: 'presence:update',
          peerId: localPeerId,
          activeSection,
          activeField,
        });
      }
    },
    [broadcastParticipants, localPeerId, mode]
  );

  const addReviewComment = useCallback(
    (text: string, targetSceneId?: string) => {
      const clean = text.trim();
      if (!clean) return;
      const comment: ReviewComment = {
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        authorId: localPeerId,
        authorName: localDisplayName,
        authorRole: localRole,
        targetSceneId,
        text: clean,
        status: 'open',
        createdAt: Date.now(),
      };
      dispatchOperation('comment', `comment:${comment.id}`, {
        type: 'comment:add',
        comment,
      });
    },
    [dispatchOperation, localDisplayName, localPeerId, localRole]
  );

  const setCommentStatus = useCallback(
    (commentId: string, status: ReviewComment['status']) => {
      if (mode === 'guest' && localRole !== 'HOST') {
        setErrorMessage('Only the room Host can approve or resolve review suggestions.');
        return;
      }
      dispatchOperation('comment', `comment:${commentId}`, {
        type: 'comment:status',
        commentId,
        status,
      });
    },
    [dispatchOperation, localRole, mode]
  );

  const dismissConflict = useCallback((conflictId: string) => {
    setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
  }, []);

  const dismissSessionEndedBanner = useCallback(() => {
    setSessionEndedBanner(null);
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const downloadLocalProjectCopy = useCallback((proj: StudioProject) => {
    exportProjectLocalBackup(proj);
  }, []);

  return useMemo(
    () => ({
      mode,
      roomId: roomState?.roomId ?? null,
      roomName: roomState?.roomName ?? '',
      localPeerId,
      localDisplayName,
      localRole,
      revision: roomState?.revision ?? 0,
      editingLocked: roomState?.editingLocked ?? false,
      connectionHealth,
      lastSyncedAt: roomState?.lastSyncedAt ?? null,
      participants: roomState?.participants ?? [],
      comments: roomState?.comments ?? [],
      activity: roomState?.activity ?? [],
      conflicts,
      pendingInvites,
      sessionEndedBanner,
      errorMessage,
      pendingGuestAnswerCode,
      parsedIncomingOffer,
      canMutate,
      createRoom,
      generateAdditionalInvite,
      acceptCollaboratorAnswer,
      renameRoom,
      assignParticipantRole,
      removeParticipant,
      toggleEditingLock,
      endSessionAsHost,
      inspectOfferCode,
      joinWithOfferCode,
      leaveSessionAsGuest,
      dispatchOperation,
      updatePresence,
      addReviewComment,
      setCommentStatus,
      dismissConflict,
      dismissSessionEndedBanner,
      clearError,
      downloadLocalProjectCopy,
    }),
    [
      acceptCollaboratorAnswer,
      addReviewComment,
      assignParticipantRole,
      canMutate,
      clearError,
      conflicts,
      connectionHealth,
      createRoom,
      dismissConflict,
      dismissSessionEndedBanner,
      dispatchOperation,
      downloadLocalProjectCopy,
      endSessionAsHost,
      errorMessage,
      generateAdditionalInvite,
      inspectOfferCode,
      joinWithOfferCode,
      leaveSessionAsGuest,
      localDisplayName,
      localPeerId,
      localRole,
      mode,
      parsedIncomingOffer,
      pendingGuestAnswerCode,
      pendingInvites,
      removeParticipant,
      renameRoom,
      roomState,
      sessionEndedBanner,
      setCommentStatus,
      toggleEditingLock,
      updatePresence,
    ]
  );
}
