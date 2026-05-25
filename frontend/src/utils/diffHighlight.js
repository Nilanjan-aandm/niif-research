import { diffWords } from 'diff';

/**
 * Compute paragraph-level differences between old and new content.
 * Returns an array of {type, text} objects.
 */
export function computeDiff(oldContent, newContent) {
  if (!oldContent || !newContent) return [];

  const changes = diffWords(oldContent, newContent);
  return changes.map((part) => ({
    type: part.added ? 'added' : part.removed ? 'removed' : 'unchanged',
    text: part.value,
  }));
}

/**
 * Check if content has meaningful changes from previous version.
 */
export function hasChanges(oldContent, newContent) {
  if (!oldContent || !newContent) return false;
  return oldContent.trim() !== newContent.trim();
}
