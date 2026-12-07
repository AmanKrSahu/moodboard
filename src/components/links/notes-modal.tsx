'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { useLinkMutations } from '@/hooks/api/use-vault';
import { getLinkDisplayTitle } from '@/lib/utils/source';
import type { SavedLink } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MarkdownNotesEditor } from '@/components/links/markdown-notes';

function NotesModalInner({ link, onClose }: { link: SavedLink; onClose: () => void }) {
  const { updateLinkNotes } = useLinkMutations();
  const [notes, setNotes] = React.useState(link.notes ?? '');
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateLinkNotes(link.id, notes);
      toast.success('Notes saved');
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save notes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Notes</DialogTitle>
        <DialogDescription className="truncate">
          {getLinkDisplayTitle(link.title, link.url)}
        </DialogDescription>
      </DialogHeader>

      <MarkdownNotesEditor value={notes} onChange={setNotes} minHeightClass="min-h-[200px]" />

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" onClick={handleSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save'
          )}
        </Button>
      </DialogFooter>
    </>
  );
}

export function NotesModal({
  open,
  onOpenChange,
  link,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  link: SavedLink | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        {open && link ? (
          <NotesModalInner
            key={`${link.id}-${link.updatedAt}`}
            link={link}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
