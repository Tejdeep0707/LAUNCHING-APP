'use client';

import { useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DeleteDialog({ name, action }: { name: string; action: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="text-rose-700 hover:bg-rose-50"
        onClick={() => dialog.current?.showModal()}
      >
        <Trash2 size={15} /> Delete
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-note"
        className="m-auto w-[min(90%,420px)] rounded-2xl p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
      >
        <h2 id="delete-title" className="text-lg font-bold">
          Delete {name}?
        </h2>
        <p id="delete-note" className="mt-3 text-sm leading-6 text-slate-600">
          This permanently removes this website, its monitoring history, incidents, alerts and
          maintenance tasks. Pause monitoring instead if you want to keep them.
        </p>
        <form className="mt-6 flex flex-wrap justify-end gap-2" action={action}>
          <Button variant="outline" onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" variant="destructive">
            Delete website
          </Button>
        </form>
      </dialog>
    </>
  );
}
