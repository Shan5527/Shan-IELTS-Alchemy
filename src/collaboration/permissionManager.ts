import type { CollaboratorRole, MutationCategory } from './types';

export interface RoleDefinition {
  id: CollaboratorRole;
  label: string;
  shortDesc: string;
  capabilities: MutationCategory[];
}

export const ROLE_DEFINITIONS: Record<CollaboratorRole, RoleDefinition> = {
  HOST: {
    id: 'HOST',
    label: 'Host',
    shortDesc: 'Full room control, permissions, locking, approval & export.',
    capabilities: [
      'meta',
      'series',
      'creative',
      'hooks',
      'script',
      'scenes',
      'audio',
      'comment',
      'admin',
    ],
  },
  EDITOR: {
    id: 'EDITOR',
    label: 'Editor',
    shortDesc: 'Can edit content, hooks, scripts, scenes, visuals & audio.',
    capabilities: [
      'meta',
      'series',
      'creative',
      'hooks',
      'script',
      'scenes',
      'audio',
      'comment',
    ],
  },
  SCRIPTWRITER: {
    id: 'SCRIPTWRITER',
    label: 'Scriptwriter',
    shortDesc: 'Can edit hooks, scripts, narration text & subtitles.',
    capabilities: ['hooks', 'script', 'comment'],
  },
  REVIEWER: {
    id: 'REVIEWER',
    label: 'Reviewer',
    shortDesc: 'Read-only project access with live comments & change suggestions.',
    capabilities: ['comment'],
  },
  VIEWER: {
    id: 'VIEWER',
    label: 'Viewer',
    shortDesc: 'Read-only live preview access.',
    capabilities: [],
  },
};

export const ASSIGNABLE_GUEST_ROLES: CollaboratorRole[] = [
  'EDITOR',
  'SCRIPTWRITER',
  'REVIEWER',
  'VIEWER',
];

/**
 * Strictly enforces role permissions and temporary host edit locks.
 * Used identically on client UI controls and host-authoritative incoming operations.
 */
export function canPerformAction(
  role: CollaboratorRole,
  category: MutationCategory,
  editingLocked: boolean
): { allowed: boolean; reason?: string } {
  const def = ROLE_DEFINITIONS[role];
  if (!def) {
    return { allowed: false, reason: 'Unknown collaborator role.' };
  }

  if (role === 'HOST') {
    return { allowed: true };
  }

  if (category === 'admin') {
    return {
      allowed: false,
      reason: 'Only the room Host can manage roles, locks, or session controls.',
    };
  }

  if (editingLocked && category !== 'comment') {
    return {
      allowed: false,
      reason: 'The Host has temporarily locked editing for review or export.',
    };
  }

  if (!def.capabilities.includes(category)) {
    return {
      allowed: false,
      reason: `Your role (${def.label}) does not have permission to modify ${category}.`,
    };
  }

  return { allowed: true };
}

export function canEditProjectStructure(
  role: CollaboratorRole,
  editingLocked: boolean
): boolean {
  return canPerformAction(role, 'scenes', editingLocked).allowed;
}

export function canEditScriptOrHooks(
  role: CollaboratorRole,
  editingLocked: boolean
): boolean {
  return canPerformAction(role, 'script', editingLocked).allowed;
}

export function canEditCreativeOrAudio(
  role: CollaboratorRole,
  editingLocked: boolean
): boolean {
  return canPerformAction(role, 'creative', editingLocked).allowed;
}

export function canPostReviewComment(
  role: CollaboratorRole,
  editingLocked: boolean
): boolean {
  return canPerformAction(role, 'comment', editingLocked).allowed;
}
