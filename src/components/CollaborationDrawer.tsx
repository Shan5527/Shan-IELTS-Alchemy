import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Copy,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  Radio,
  Shield,
  Unlock,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  ASSIGNABLE_GUEST_ROLES,
  ROLE_DEFINITIONS,
} from '../collaboration/permissionManager';
import { buildInvitationUrl, isWebRtcSupported } from '../collaboration/signalling';
import type { CollaborationController } from '../collaboration/useCollaboration';
import type { CollaboratorRole } from '../collaboration/types';
import type { StudioProject } from '../weekdaySeries/types';

interface CollaborationDrawerProps {
  open: boolean;
  initialTab?: 'host' | 'join';
  collab: CollaborationController;
  project: StudioProject;
  onClose: () => void;
}

export function CollaborationDrawer({
  open,
  initialTab = 'host',
  collab,
  project,
  onClose,
}: CollaborationDrawerProps) {
  const [lobbyTab, setLobbyTab] = useState<'host' | 'join'>(initialTab);
  const [hostNameInput, setHostNameInput] = useState('Studio Host');
  const [roomNameInput, setRoomNameInput] = useState(
    `${project.meta.title || 'IELTS Reel'} Room`
  );
  const [guestNameInput, setGuestNameInput] = useState('');
  const [incomingOfferInput, setIncomingOfferInput] = useState('');
  const [hostAnswerPaste, setHostAnswerPaste] = useState('');
  const [commentText, setCommentText] = useState('');
  const [roomRenameDraft, setRoomRenameDraft] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const webRtcAvailable = isWebRtcSupported();

  useEffect(() => {
    setLobbyTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (collab.parsedIncomingOffer && collab.mode === 'solo') {
      setLobbyTab('join');
      if (typeof window !== 'undefined') {
        const param = new URLSearchParams(window.location.search).get('invite');
        if (param && !incomingOfferInput) {
          setIncomingOfferInput(param);
        }
      }
    }
  }, [collab.parsedIncomingOffer, collab.mode, incomingOfferInput]);

  useEffect(() => {
    setRoomRenameDraft(collab.roomName);
  }, [collab.roomName]);

  const activePendingInvite = collab.pendingInvites.find(
    (slot) => slot.status === 'awaiting-answer'
  ) ?? collab.pendingInvites[0];

  // Generate real QR code for the active serverless WebRTC invite offer URL
  useEffect(() => {
    if (!activePendingInvite?.offerCode) {
      setQrDataUrl(null);
      return;
    }
    const url = buildInvitationUrl(activePendingInvite.offerCode);
    QRCode.toDataURL(url, {
      width: 196,
      margin: 1,
      errorCorrectionLevel: 'L',
      color: { dark: '#202923', light: '#FFFFFF' },
    })
      .then((data) => setQrDataUrl(data))
      .catch(() => setQrDataUrl(null));
  }, [activePendingInvite?.offerCode]);

  if (!open) return null;

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setLocalError('Clipboard unavailable. Select and copy the code manually.');
    }
  };

  const handleCreateRoom = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      await collab.createRoom(hostNameInput, roomNameInput, project);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to start collaboration room.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    setLocalError(null);
    if (!guestNameInput.trim()) {
      setLocalError('Please enter your display name before joining.');
      return;
    }
    setBusy(true);
    try {
      await collab.joinWithOfferCode(incomingOfferInput, guestNameInput);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to parse host invitation code.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAnswer = async () => {
    setLocalError(null);
    if (!hostAnswerPaste.trim()) {
      setLocalError('Paste the collaborator Response Code (LM-ANSWER) first.');
      return;
    }
    setBusy(true);
    try {
      await collab.acceptCollaboratorAnswer(hostAnswerPaste);
      setHostAnswerPaste('');
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Could not verify collaborator response.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    collab.addReviewComment(commentText);
    setCommentText('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collab-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#202923]/45 backdrop-blur-[1px]"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#202923]/20 bg-[#F5F2EA] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#202923]/14 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <div>
              <p
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#2E5A44]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Peer-to-Peer WebRTC Collaboration
              </p>
              <h2
                id="collab-drawer-title"
                className="text-lg font-semibold text-[#202923]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {collab.mode === 'solo'
                  ? 'Collaboration Lobby'
                  : collab.roomName || 'Live Studio Room'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close collaboration panel"
            className="border border-[#202923]/18 bg-[#F5F2EA] p-1.5 text-[#202923] hover:border-[#202923]/45"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {!webRtcAvailable && (
            <div
              role="alert"
              className="border border-[#9E2A2B]/40 bg-[#9E2A2B]/8 p-3 text-xs text-[#7A1E1F]"
            >
              WebRTC is unavailable in this browser. Live peer-to-peer rooms require a modern browser supporting RTCPeerConnection.
            </div>
          )}

          {(localError || collab.errorMessage) && (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 border border-[#9E2A2B]/40 bg-[#9E2A2B]/8 p-3 text-xs text-[#7A1E1F]"
            >
              <span>{localError || collab.errorMessage}</span>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  collab.clearError();
                }}
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* ================= LOBBY VIEW (SOLO) ================= */}
          {collab.mode === 'solo' && (
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Collaboration mode"
                className="grid grid-cols-2 border border-[#202923]/18 bg-white p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyTab === 'host'}
                  onClick={() => setLobbyTab('host')}
                  className={`py-2 text-xs font-medium ${
                    lobbyTab === 'host'
                      ? 'bg-[#202923] text-[#F5F2EA]'
                      : 'text-[#202923]/75 hover:text-[#202923]'
                  }`}
                >
                  Create Room (Host)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyTab === 'join'}
                  onClick={() => setLobbyTab('join')}
                  className={`py-2 text-xs font-medium ${
                    lobbyTab === 'join'
                      ? 'bg-[#202923] text-[#F5F2EA]'
                      : 'text-[#202923]/75 hover:text-[#202923]'
                  }`}
                >
                  Join Existing Room
                </button>
              </div>

              {lobbyTab === 'host' ? (
                <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
                  <p className="text-xs leading-relaxed text-[#202923]/75">
                    Your browser acts as the temporary authoritative <strong>Host</strong>. Invite up to 5 teammates via WebRTC DataChannels. When you end the session, the room closes and temporary data is cleared.
                  </p>

                  <div>
                    <label
                      htmlFor="host-display-name"
                      className="mb-1 block text-xs font-medium text-[#202923]/80"
                    >
                      Your display name
                    </label>
                    <input
                      id="host-display-name"
                      type="text"
                      value={hostNameInput}
                      onChange={(e) => setHostNameInput(e.target.value)}
                      placeholder="e.g. Shanmugapriyan"
                      className="w-full border border-[#202923]/20 bg-[#F5F2EA]/40 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="host-room-name"
                      className="mb-1 block text-xs font-medium text-[#202923]/80"
                    >
                      Room name
                    </label>
                    <input
                      id="host-room-name"
                      type="text"
                      value={roomNameInput}
                      onChange={(e) => setRoomNameInput(e.target.value)}
                      placeholder="e.g. Friday Fluency Sprint"
                      className="w-full border border-[#202923]/20 bg-[#F5F2EA]/40 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busy || !webRtcAvailable}
                    onClick={handleCreateRoom}
                    className="flex w-full items-center justify-center gap-2 bg-[#2E5A44] px-4 py-2.5 text-xs font-semibold text-[#F5F2EA] hover:bg-[#202923] disabled:opacity-45"
                  >
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{busy ? 'Initializing WebRTC Host…' : 'Create Temporary Room'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
                  <p className="text-xs leading-relaxed text-[#202923]/75">
                    Paste the Host’s <strong>Invitation Code</strong> or full invite URL below. Your browser will generate a <strong>Response Code</strong> for the Host to confirm so WebRTC connects directly without any signalling server.
                  </p>

                  {collab.parsedIncomingOffer && (
                    <div className="border border-[#2E5A44]/30 bg-[#2E5A44]/6 px-3 py-2 text-xs text-[#202923]">
                      Detected Room: <strong>{collab.parsedIncomingOffer.roomName}</strong> (Host:{' '}
                      {collab.parsedIncomingOffer.hostName})
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="guest-display-name"
                      className="mb-1 block text-xs font-medium text-[#202923]/80"
                    >
                      Your display name
                    </label>
                    <input
                      id="guest-display-name"
                      type="text"
                      value={guestNameInput}
                      onChange={(e) => setGuestNameInput(e.target.value)}
                      placeholder="e.g. Rajalakshmi"
                      className="w-full border border-[#202923]/20 bg-[#F5F2EA]/40 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="guest-offer-input"
                      className="mb-1 block text-xs font-medium text-[#202923]/80"
                    >
                      Host Invitation Code (LM-OFFER) or Invite URL
                    </label>
                    <textarea
                      id="guest-offer-input"
                      rows={3}
                      value={incomingOfferInput}
                      onChange={(e) => {
                        setIncomingOfferInput(e.target.value);
                        try {
                          if (e.target.value.trim().length > 20) {
                            collab.inspectOfferCode(e.target.value);
                          }
                        } catch {
                          // Wait until user clicks Join
                        }
                      }}
                      placeholder="Paste LM-OFFER:... or invite link"
                      className="w-full border border-[#202923]/20 bg-[#F5F2EA]/40 px-3 py-2 font-mono text-[11px] text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busy || !webRtcAvailable}
                    onClick={handleJoinRoom}
                    className="flex w-full items-center justify-center gap-2 bg-[#202923] px-4 py-2.5 text-xs font-semibold text-[#F5F2EA] hover:bg-[#2E5A44] disabled:opacity-45"
                  >
                    <span>
                      {busy ? 'Generating WebRTC Response…' : 'Generate Response Code & Connect'}
                    </span>
                  </button>
                </div>
              )}

              {/* Honest Network / STUN Note */}
              <div className="border border-[#202923]/12 bg-white/75 p-3.5 text-[11px] leading-relaxed text-[#202923]/70">
                <strong className="text-[#202923]">How serverless WebRTC works here:</strong>{' '}
                Connections use direct peer-to-peer RTCDataChannels with public Google STUN servers for NAT discovery and zero backend database. Strict corporate firewalls or symmetric NATs without a TURN relay may block direct links.
              </div>
            </div>
          )}

          {/* ================= GUEST HANDSHAKE STEP ================= */}
          {collab.mode === 'guest' && collab.pendingGuestAnswerCode && (
            <div className="space-y-3 border border-[#A96B1A]/45 bg-white p-4">
              <p
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A96B1A]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Step 2 of 2 · Send Response Code to Host
              </p>
              <p className="text-xs text-[#202923]/75">
                Copy this WebRTC Response Code and send it back to the Host. As soon as the Host confirms it, your studio synchronizes automatically.
              </p>
              <textarea
                readOnly
                rows={3}
                aria-label="Generated WebRTC Response Code"
                data-testid="guest-answer-code"
                value={collab.pendingGuestAnswerCode}
                className="w-full border border-[#202923]/18 bg-[#F5F2EA] p-2 font-mono text-[10px] text-[#202923]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText('guest-answer', collab.pendingGuestAnswerCode || '')
                  }
                  className="inline-flex items-center gap-1.5 bg-[#202923] px-3.5 py-2 text-xs font-medium text-[#F5F2EA] hover:bg-[#2E5A44]"
                >
                  {copiedId === 'guest-answer' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied Response Code</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Response Code</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void collab.leaveSessionAsGuest()}
                  className="text-xs text-[#9E2A2B] hover:underline"
                >
                  Cancel Join
                </button>
              </div>
            </div>
          )}

          {/* ================= ACTIVE LIVE ROOM ================= */}
          {collab.mode !== 'solo' && (
            <div className="space-y-4">
              {/* Room Status Bar */}
              <div className="space-y-3 border border-[#202923]/14 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 ${
                        collab.connectionHealth === 'connected'
                          ? 'bg-[#2E5A44]'
                          : collab.connectionHealth === 'reconnecting'
                            ? 'bg-[#D9AC62]'
                            : 'bg-[#9E2A2B]'
                      }`}
                    />
                    <span
                      className="font-mono text-xs font-semibold text-[#202923]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {collab.roomId || 'Connecting…'}
                    </span>
                    <span className="border border-[#202923]/15 bg-[#F5F2EA] px-2 py-0.5 font-mono text-[10px] uppercase text-[#2E5A44]">
                      {collab.localRole}
                    </span>
                  </div>

                  <span
                    className="font-mono text-[10px] text-[#202923]/60 tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Rev #{collab.revision} ·{' '}
                    {collab.lastSyncedAt
                      ? `Synced ${new Date(collab.lastSyncedAt).toLocaleTimeString()}`
                      : 'Awaiting sync'}
                  </span>
                </div>

                {collab.mode === 'host' && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#202923]/10 pt-3">
                    <input
                      type="text"
                      aria-label="Rename room"
                      value={roomRenameDraft}
                      onChange={(e) => setRoomRenameDraft(e.target.value)}
                      onBlur={() => collab.renameRoom(roomRenameDraft)}
                      className="min-w-0 flex-1 border border-[#202923]/18 bg-[#F5F2EA]/50 px-2.5 py-1.5 text-xs text-[#202923]"
                    />
                    <button
                      type="button"
                      onClick={collab.toggleEditingLock}
                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium ${
                        collab.editingLocked
                          ? 'border-[#A96B1A] bg-[#A96B1A] text-white'
                          : 'border-[#202923]/20 bg-white text-[#202923]'
                      }`}
                    >
                      {collab.editingLocked ? (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>Locked</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3 w-3" />
                          <span>Lock Edits</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void collab.endSessionAsHost()}
                      className="bg-[#9E2A2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7A1E1F]"
                    >
                      End Session
                    </button>
                  </div>
                )}

                {collab.mode === 'guest' && (
                  <div className="flex items-center justify-between border-t border-[#202923]/10 pt-2.5 text-xs">
                    <span className="text-[#202923]/70">
                      {collab.editingLocked
                        ? 'Editing is currently paused by the Host.'
                        : ROLE_DEFINITIONS[collab.localRole].shortDesc}
                    </span>
                    <button
                      type="button"
                      onClick={() => void collab.leaveSessionAsGuest()}
                      className="font-medium text-[#9E2A2B] hover:underline"
                    >
                      Leave Room
                    </button>
                  </div>
                )}
              </div>

              {/* Conflict Notifications */}
              {collab.conflicts.length > 0 && (
                <div className="space-y-2">
                  {collab.conflicts.map((conf) => (
                    <div
                      key={conf.id}
                      role="status"
                      className="flex items-start justify-between gap-2 border border-[#D9AC62] bg-[#D9AC62]/15 p-3 text-xs text-[#202923]"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A96B1A]" />
                        <span>{conf.message}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => collab.dismissConflict(conf.id)}
                        aria-label="Dismiss conflict notice"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* HOST INVITATION & SERVERLESS HANDSHAKE PANEL */}
              {collab.mode === 'host' && (
                <div className="space-y-3 border border-[#202923]/14 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#202923]">
                      Invite Collaborators (Up to 5 Peers)
                    </h3>
                    <button
                      type="button"
                      onClick={() => void collab.generateAdditionalInvite()}
                      className="inline-flex items-center gap-1 border border-[#202923]/20 bg-[#F5F2EA] px-2.5 py-1 text-[11px] font-medium text-[#202923] hover:border-[#2E5A44]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>New Peer Slot</span>
                    </button>
                  </div>

                  {activePendingInvite && (
                    <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt="WebRTC Room Invitation QR Code"
                            className="h-32 w-32 shrink-0 border border-[#202923]/15 bg-white p-1"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-2">
                          <p className="text-xs font-medium text-[#202923]">
                            1. Share this Invite Code or QR Link with one teammate:
                          </p>
                          <textarea
                            readOnly
                            rows={2}
                            aria-label="Host WebRTC Invitation Code"
                            data-testid="host-offer-code"
                            value={activePendingInvite.offerCode}
                            className="w-full border border-[#202923]/18 bg-white p-1.5 font-mono text-[10px] text-[#202923]"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                copyText('offer-code', activePendingInvite.offerCode)
                              }
                              className="inline-flex items-center gap-1 bg-[#202923] px-2.5 py-1.5 text-[11px] font-medium text-[#F5F2EA] hover:bg-[#2E5A44]"
                            >
                              {copiedId === 'offer-code' ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>Copy Offer Code</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  'offer-url',
                                  buildInvitationUrl(activePendingInvite.offerCode)
                                )
                              }
                              className="inline-flex items-center gap-1 border border-[#202923]/20 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#202923] hover:border-[#2E5A44]"
                            >
                              {copiedId === 'offer-url' ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Link2 className="h-3 w-3" />
                              )}
                              <span>Copy Invite Link</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-[#202923]/12 pt-3">
                        <label
                          htmlFor="host-answer-paste"
                          className="mb-1 block text-xs font-medium text-[#202923]"
                        >
                          2. Paste their Response Code (LM-ANSWER) to complete handshake:
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="host-answer-paste"
                            type="text"
                            value={hostAnswerPaste}
                            onChange={(e) => setHostAnswerPaste(e.target.value)}
                            placeholder="Paste LM-ANSWER:..."
                            className="min-w-0 flex-1 border border-[#202923]/20 bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#202923]"
                          />
                          <button
                            type="button"
                            disabled={busy || !hostAnswerPaste.trim()}
                            onClick={handleConfirmAnswer}
                            className="bg-[#2E5A44] px-3 py-1.5 text-xs font-medium text-[#F5F2EA] hover:bg-[#202923] disabled:opacity-45"
                          >
                            Confirm & Connect
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* PARTICIPANTS & ROLE PERMISSIONS */}
              <div className="space-y-2.5 border border-[#202923]/14 bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#202923]">
                    <Shield className="h-3.5 w-3.5 text-[#2E5A44]" />
                    <span>Participants ({collab.participants.length})</span>
                  </h3>
                </div>

                <div className="space-y-2">
                  {collab.participants.map((p) => (
                    <div
                      key={p.peerId}
                      data-testid={`participant-row-${p.displayName}`}
                      className="flex flex-wrap items-center justify-between gap-2 border border-[#202923]/10 bg-[#F5F2EA]/50 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center text-[11px] font-bold text-[#F5F2EA]"
                          style={{ backgroundColor: p.color }}
                        >
                          {p.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-[#202923]">
                              {p.displayName}
                            </span>
                            <span
                              className={`h-2 w-2 ${
                                p.status === 'online'
                                  ? 'bg-[#2E5A44]'
                                  : p.status === 'reconnecting'
                                    ? 'bg-[#D9AC62]'
                                    : 'bg-[#9E2A2B]'
                              }`}
                              title={p.status}
                            />
                          </div>
                          <p className="text-[10px] text-[#202923]/60">
                            {p.activeField
                              ? `Editing ${p.activeField}`
                              : p.status === 'online'
                                ? 'Active in studio'
                                : p.status}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {collab.mode === 'host' && p.role !== 'HOST' ? (
                          <>
                            <select
                              aria-label={`Role for ${p.displayName}`}
                              value={p.role}
                              onChange={(e) =>
                                collab.assignParticipantRole(
                                  p.peerId,
                                  e.target.value as CollaboratorRole
                                )
                              }
                              className="border border-[#202923]/20 bg-white px-2 py-1 text-[11px] text-[#202923]"
                            >
                              {ASSIGNABLE_GUEST_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_DEFINITIONS[r].label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              aria-label={`Remove ${p.displayName}`}
                              onClick={() => collab.removeParticipant(p.peerId)}
                              className="p-1 text-[#202923]/55 hover:text-[#9E2A2B]"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="border border-[#202923]/15 bg-white px-2 py-0.5 font-mono text-[10px] uppercase text-[#2E5A44]">
                            {p.role}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* REVIEW COMMENTS & SUGGESTIONS */}
              <div className="space-y-3 border border-[#202923]/14 bg-white p-4">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#202923]">
                  <MessageSquare className="h-3.5 w-3.5 text-[#2E5A44]" />
                  <span>Review Notes & Suggestions ({collab.comments.length})</span>
                </h3>

                {collab.canMutate('comment') && (
                  <form onSubmit={handlePostComment} className="flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Suggest a script tweak or hook note…"
                      className="min-w-0 flex-1 border border-[#202923]/20 bg-[#F5F2EA]/50 px-2.5 py-1.5 text-xs text-[#202923]"
                    />
                    <button
                      type="submit"
                      className="bg-[#202923] px-3 py-1.5 text-xs font-medium text-[#F5F2EA] hover:bg-[#2E5A44]"
                    >
                      Post
                    </button>
                  </form>
                )}

                {collab.comments.length === 0 ? (
                  <p className="text-xs text-[#202923]/55">
                    No review comments yet. Reviewers, Scriptwriters, Editors, and Host can leave suggestions here.
                  </p>
                ) : (
                  <div className="max-h-40 space-y-2 overflow-y-auto">
                    {collab.comments.map((c) => (
                      <div
                        key={c.id}
                        className="border border-[#202923]/10 bg-[#F5F2EA]/40 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#202923]">
                            {c.authorName}{' '}
                            <span className="font-mono text-[10px] font-normal text-[#2E5A44]">
                              ({c.authorRole})
                            </span>
                          </span>
                          <span className="font-mono text-[10px] uppercase text-[#202923]/55">
                            {c.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[#202923]/80">{c.text}</p>
                        {collab.mode === 'host' && c.status === 'open' && (
                          <div className="mt-1.5 flex gap-2">
                            <button
                              type="button"
                              onClick={() => collab.setCommentStatus(c.id, 'approved')}
                              className="text-[11px] font-medium text-[#2E5A44] hover:underline"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => collab.setCommentStatus(c.id, 'resolved')}
                              className="text-[11px] text-[#202923]/65 hover:underline"
                            >
                              Resolve
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* LIVE ACTIVITY FEED */}
              <div className="space-y-2 border border-[#202923]/14 bg-white p-4">
                <h3 className="text-sm font-semibold text-[#202923]">Activity Feed</h3>
                <div className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                  {collab.activity.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-baseline justify-between gap-2 border-b border-[#202923]/6 pb-1 last:border-0"
                    >
                      <span className="text-[#202923]/80">
                        <strong className="text-[#202923]">{item.actorName}</strong>{' '}
                        {item.summary}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#202923]/45 tabular-nums">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
