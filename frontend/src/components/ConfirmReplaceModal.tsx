// Confirmation modal when starting a new board while notes already exist
import { AlertTriangle, Download } from 'lucide-react';

interface Props {
  open: boolean;
  onCancel: () => void;
  onDownload: () => void;
  onReplace: () => void;
}

export function ConfirmReplaceModal({ open, onCancel, onDownload, onReplace }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-board-title"
    >
      <div className="bg-white border border-border rounded-card shadow-xl max-w-md w-full p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-amber-600" aria-hidden="true" />
          </div>
          <div>
            <h2 id="replace-board-title" className="font-semibold text-base text-text">
              Replace your current board?
            </h2>
            <p className="text-sm text-text-secondary mt-1">
              Your notes and chat will be removed. Download them first?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          <button
            onClick={onCancel}
            className="border border-border bg-white hover:bg-surface text-text-secondary hover:text-text px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onDownload}
            className="flex items-center gap-1.5 border border-border bg-white hover:bg-surface text-primary px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download notes (.txt)
          </button>
          <button
            onClick={onReplace}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Replace
          </button>
        </div>
      </div>
    </div>
  );
}
