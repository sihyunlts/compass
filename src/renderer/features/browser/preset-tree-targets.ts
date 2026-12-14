import { canHoverPresetMoveDestination } from '../../../shared/preset/entry-move';
import {
  arePresetPathsEqual,
  normalizePresetEntrySelection,
  type PresetEntrySelectionItem,
} from '../../../shared/preset/entry-selection';
import type { PresetFileKind } from '../../../shared/preset/file';
import {
  resolvePresetSelectionContextTarget,
  type PresetBrowserContextTarget,
  type PresetEntryContextTarget,
} from '../context-menu/types';
import type { BrowserPresetMoveDestination } from './preset-move-drag.svelte';
import type { PendingPresetFolderNode, VisibleBrowserTreeNode } from './types';

export const isPendingPresetFolderRow = (
  node: VisibleBrowserTreeNode,
): node is PendingPresetFolderNode =>
  node.kind === 'folder' && 'isPending' in node && node.isPending;

const presetLocation = (
  node: VisibleBrowserTreeNode,
): Omit<BrowserPresetMoveDestination, 'rowId'> =>
  'presetRelativePath' in node
    ? { presetType: 'device', source: 'user', relativePath: [...node.presetRelativePath] }
    : { presetType: node.presetType, source: node.source, relativePath: [...node.relativePath] };

export const resolvePresetContextMenuTarget = (
  node: VisibleBrowserTreeNode,
): PresetEntryContextTarget | null => {
  if (isPendingPresetFolderRow(node)) return null;
  if (node.kind === 'preset') {
    return {
      kind: 'preset-entry',
      ...presetLocation(node),
      entryKind: 'file',
      canShowInfo: node.loadStatus === 'loaded',
    };
  }

  // A virtual device directory accepts drops even before it has a context menu.
  const isDeviceDirectory = 'presetDirectoryExists' in node;
  if (isDeviceDirectory && !node.presetDirectoryExists) return null;
  return {
    kind: 'preset-entry',
    ...presetLocation(node),
    entryKind: 'directory',
    isSystemFolder: isDeviceDirectory || node.source === 'bundled',
  };
};

export const resolveSelectedPresetContextMenuTarget = (
  clickedTarget: PresetEntryContextTarget,
  selectedNodes: readonly VisibleBrowserTreeNode[],
): PresetBrowserContextTarget => resolvePresetSelectionContextTarget(
  clickedTarget,
  selectedNodes
    .map(resolvePresetContextMenuTarget)
    .filter((target) => target !== null),
);

export const matchesPresetEntrySelection = (
  node: VisibleBrowserTreeNode,
  entry: PresetEntrySelectionItem,
): boolean => {
  const target = resolvePresetContextMenuTarget(node);
  return target?.entryKind === entry.entryKind
    && target.presetType === entry.presetType
    && arePresetPathsEqual(target.relativePath, entry.relativePath);
};

const resolveDragTarget = (node: VisibleBrowserTreeNode): PresetEntryContextTarget | null => {
  if (node.kind === 'preset' && node.loadStatus === 'error') return null;
  const target = resolvePresetContextMenuTarget(node);
  if (!target || target.relativePath.length === 0 || target.isSystemFolder) return null;
  // Bundled files can be dragged to the rack, but not moved within the browser.
  return target.source === 'user' || target.entryKind === 'file' ? target : null;
};

interface PresetDragSelection {
  entries: PresetEntryContextTarget[];
  sourceRowIds: string[];
  sourceNode: VisibleBrowserTreeNode | null;
}

export const resolvePresetDragSelection = (
  clickedNode: VisibleBrowserTreeNode,
  selectedNodes: readonly VisibleBrowserTreeNode[],
): PresetDragSelection | null => {
  const clicked = resolveDragTarget(clickedNode);
  if (!clicked) return null;

  const candidates: { node: VisibleBrowserTreeNode; target: PresetEntryContextTarget }[] = [];
  for (const node of selectedNodes) {
    const target = node === clickedNode ? clicked : resolveDragTarget(node);
    if (target && target.source === clicked.source && target.presetType === clicked.presetType) {
      candidates.push({ node, target });
    }
  }

  // Highlight every chosen row, but move a selected folder and its children only once.
  const entries = normalizePresetEntrySelection(candidates.map(({ target }) => target));
  if (entries.length === 0) return null;
  return {
    entries,
    sourceRowIds: candidates.map(({ node }) => node.id),
    sourceNode: entries.length === 1
      ? candidates.find(({ target }) => target === entries[0])?.node ?? clickedNode
      : null,
  };
};

export const resolvePresetMoveDestination = (
  rowOrRoot: VisibleBrowserTreeNode | PresetFileKind | null | undefined,
  entries: readonly PresetEntryContextTarget[],
): BrowserPresetMoveDestination | null => {
  if (!rowOrRoot || !entries.every((entry) => entry.source === 'user')) return null;
  let destination: BrowserPresetMoveDestination;
  if (typeof rowOrRoot === 'string') {
    destination = { presetType: rowOrRoot, source: 'user', relativePath: [], rowId: null };
  } else {
    if (rowOrRoot.kind === 'preset' || isPendingPresetFolderRow(rowOrRoot)) return null;
    destination = { ...presetLocation(rowOrRoot), rowId: rowOrRoot.id };
  }
  return destination.source === 'user' && canHoverPresetMoveDestination(entries, destination)
    ? destination
    : null;
};
