// UploadScreen – Screen 1: hero, drag-drop upload, expectations, features
import { useRef, useState, useCallback } from 'react';
import { Upload, ImageIcon, X, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_SIZE_MB = 20;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

interface Props {
  onExtract: (file: File) => void;
}

interface FileInfo {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

export function UploadScreen({ onExtract }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback((file: File) => {
    setClientError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setClientError(`Unsupported file type "${file.type}". Please upload PNG, JPG, or WEBP.`);
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setClientError(`File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${MAX_SIZE_MB} MB.`);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setFileInfo({ file, previewUrl: url, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const handleRemove = () => {
    if (fileInfo) URL.revokeObjectURL(fileInfo.previewUrl);
    setFileInfo(null);
    setClientError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const isSmall = fileInfo && (fileInfo.width < 640 || fileInfo.height < 480);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      {/* Hero */}
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-text mb-2">
          AI <span className="text-primary">Whiteboard</span> Companion
        </h1>
        <p className="text-text-secondary text-base">
          Turn your classroom whiteboard into organized notes and ask questions about it.
        </p>
      </div>

      {/* Upload card */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload whiteboard image – click or drop a file here"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !fileInfo && inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); !fileInfo && inputRef.current?.click(); } }}
        className={`border-2 border-dashed rounded-card p-8 text-center cursor-pointer transition-colors mb-6 ${
          dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-surface'
        } ${fileInfo ? 'cursor-default' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          className="sr-only"
          aria-hidden="true"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />

        {!fileInfo ? (
          <>
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <ImageIcon className="w-7 h-7 text-primary" />
              </div>
            </div>
            <p className="font-semibold text-text mb-1">Upload Whiteboard Image</p>
            <p className="text-sm text-text-secondary mb-4">Drag and drop or click to choose a file</p>
            <button
              type="button"
              className="bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
              onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
            >
              Choose Image
            </button>
            <p className="text-xs text-text-secondary mt-3">PNG, JPG, JPEG, WEBP · max {MAX_SIZE_MB} MB</p>
          </>
        ) : (
          <div onClick={(e) => e.stopPropagation()} className="cursor-auto">
            <img
              src={fileInfo.previewUrl}
              alt="Whiteboard preview"
              className="max-h-72 mx-auto rounded-lg object-contain mb-3"
            />
            <p className="text-sm font-medium text-text truncate">{fileInfo.file.name}</p>
            <p className="text-xs text-text-secondary mb-2">{fileInfo.width} × {fileInfo.height}px</p>
            {isSmall && (
              <div className="flex items-center gap-1.5 justify-center text-xs text-amber-700 mb-3">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                Image is small – extraction quality may be lower. A higher-resolution photo works better.
              </div>
            )}
            <div className="flex gap-3 justify-center flex-wrap">
              <button
                onClick={handleRemove}
                className="flex items-center gap-1.5 text-sm text-text-secondary hover:text-red-600 transition-colors"
              >
                <X className="w-4 h-4" /> Remove
              </button>
              <button
                onClick={() => onExtract(fileInfo.file)}
                className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                ✨ Extract notes
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Client-side error */}
      {clientError && (
        <div className="flex gap-2 items-start p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm mb-6">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {clientError}
        </div>
      )}

      {/* What it does / struggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="bg-white border border-border rounded-card p-5 shadow-card">
          <h2 className="font-semibold text-sm flex items-center gap-1.5 mb-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> What it does well
          </h2>
          <ul className="text-sm text-text-secondary space-y-1.5">
            <li>• Reads clear handwritten and printed whiteboard text</li>
            <li>• Writes equations as clean LaTeX</li>
            <li>• Extracts key terms, variables and definitions</li>
            <li>• Describes diagrams, graphs and tables</li>
          </ul>
        </div>
        <div className="bg-white border border-border rounded-card p-5 shadow-card">
          <h2 className="font-semibold text-sm flex items-center gap-1.5 mb-3">
            <XCircle className="w-4 h-4 text-amber-500" /> Where it struggles
          </h2>
          <ul className="text-sm text-text-secondary space-y-1.5">
            <li>• Blurry photos, low light or sharp camera angles</li>
            <li>• Faint or partly erased marker writing</li>
            <li>• Equations cut off at the edge or hidden by glare</li>
            <li>• It can misread handwriting – you review everything</li>
          </ul>
        </div>
      </div>
      <p className="text-xs text-text-secondary text-center mb-8">
        📸 <strong>Photo tips:</strong> good lighting, shoot straight-on, keep the whole board in frame, avoid glare.
      </p>

      {/* Key features */}
      <div className="bg-white border border-border rounded-card p-5 shadow-card mb-4">
        <h2 className="font-semibold text-sm text-text mb-4">Key features</h2>
        <div className="flex flex-wrap gap-3">
          {(['📤 Upload', '🗂️ Extract & Organize', '✏️ Review & Edit', '💬 Ask Questions', '📥 Export Notes'] as const).map((f) => (
            <span key={f} className="text-xs bg-surface border border-border rounded-full px-3 py-1.5 text-text-secondary">{f}</span>
          ))}
        </div>
      </div>

      {/* HAI concepts */}
      <div className="bg-white border border-border rounded-card p-5 shadow-card">
        <h2 className="font-semibold text-sm text-text mb-4">HAI concepts applied</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: '🛡️', title: 'Appropriate Trust', desc: 'Indicates possible errors and encourages verification.' },
            { icon: '👤', title: 'Human-in-the-Loop', desc: 'User reviews and corrects AI-generated content.' },
            { icon: '⚠️', title: 'Communicating Uncertainty', desc: 'Flags unclear or low-confidence content to check.' },
          ].map((c) => (
            <div key={c.title} className="bg-surface rounded-xl p-4 border border-border">
              <div className="text-xl mb-1" aria-hidden="true">{c.icon}</div>
              <div className="font-semibold text-xs text-text mb-1">{c.title}</div>
              <div className="text-xs text-text-secondary leading-relaxed">{c.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
