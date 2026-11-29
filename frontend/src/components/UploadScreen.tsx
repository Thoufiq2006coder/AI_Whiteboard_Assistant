// UploadScreen – Screen 1: hero, drag-drop upload (PNG/JPG/WEBP/HEIC), what to expect
import { useRef, useState, useCallback, useEffect } from 'react';
import { ImageIcon, X, AlertCircle, CheckCircle2, XCircle, FileImage } from 'lucide-react';

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.heic', '.heif']);
const MAX_SIZE_MB = 20;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

interface Props {
  onExtract: (file: File) => void;
}

interface FileInfo {
  file: File;
  previewUrl: string | null;
  width: number;
  height: number;
  isHeicFallback: boolean;
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function UploadScreen({ onExtract }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Revoke object URL on unmount or when replaced
  useEffect(() => {
    const url = fileInfo?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [fileInfo?.previewUrl]);

  const handleFile = useCallback((file: File) => {
    setClientError(null);
    const ext = getExtension(file.name);
    const typeAllowed = file.type ? ALLOWED_TYPES.has(file.type.toLowerCase()) : false;
    const extAllowed = ALLOWED_EXTENSIONS.has(ext);

    if (!typeAllowed && !extAllowed) {
      setClientError(
        `Unsupported file "${file.name}". Please upload a PNG, JPG, WEBP, or HEIC photo.`
      );
      return;
    }
    if (file.size === 0) {
      setClientError('This file is empty. Please choose a valid whiteboard photo.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setClientError(
        `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${MAX_SIZE_MB} MB.`
      );
      return;
    }

    const isHeic = ext === '.heic' || ext === '.heif' || file.type.toLowerCase().includes('heic') || file.type.toLowerCase().includes('heif');
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      setFileInfo({
        file,
        previewUrl: url,
        width: img.naturalWidth,
        height: img.naturalHeight,
        isHeicFallback: false,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (isHeic) {
        // Most desktop browsers cannot natively preview HEIC, but the backend converts it
        setFileInfo({
          file,
          previewUrl: null,
          width: 0,
          height: 0,
          isHeicFallback: true,
        });
      } else {
        setFileInfo(null);
        setClientError('That image could not be opened. It may be corrupt or in an unsupported format.');
        if (inputRef.current) inputRef.current.value = '';
      }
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
    setFileInfo(null);
    setClientError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const isSmall =
    fileInfo &&
    !fileInfo.isHeicFallback &&
    fileInfo.width > 0 &&
    (fileInfo.width < 640 || fileInfo.height < 480);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero */}
      <div className="text-center mb-8">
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
        className={`bg-white border-2 border-dashed rounded-card p-8 text-center transition-colors mb-6 ${
          dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
        } ${fileInfo ? 'cursor-default' : 'cursor-pointer'}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.heic,.heif,image/png,image/jpeg,image/webp,image/heic,image/heif"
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
            <p className="text-xs text-text-secondary mt-3">PNG, JPG, JPEG, WEBP, HEIC · max {MAX_SIZE_MB} MB</p>
          </>
        ) : (
          <div onClick={(e) => e.stopPropagation()} className="cursor-auto">
            {fileInfo.previewUrl ? (
              <img
                src={fileInfo.previewUrl}
                alt="Whiteboard preview"
                className="max-h-72 mx-auto rounded-lg object-contain mb-3"
              />
            ) : (
              <div className="max-w-xs mx-auto bg-surface border border-border rounded-xl p-6 mb-3 flex flex-col items-center gap-2">
                <FileImage className="w-10 h-10 text-primary" aria-hidden="true" />
                <p className="text-xs text-text-secondary">
                  HEIC photo ready — preview will appear after extraction
                </p>
              </div>
            )}

            <p className="text-sm font-medium text-text truncate">{fileInfo.file.name}</p>
            <p className="text-xs text-text-secondary mb-2">
              {fileInfo.width > 0
                ? `${fileInfo.width} × ${fileInfo.height}px`
                : `${(fileInfo.file.size / 1024 / 1024).toFixed(2)} MB`}
            </p>

            {isSmall && (
              <div className="flex items-center gap-1.5 justify-center text-xs text-amber-700 mb-3">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                Image is small – extraction quality may be lower. A higher-resolution photo works better.
              </div>
            )}

            <div className="flex gap-3 justify-center flex-wrap mt-2">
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
        <div
          role="alert"
          className="flex gap-2 items-start p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm mb-6"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {clientError}
        </div>
      )}

      {/* Slim "What to expect" section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div className="bg-white border border-border rounded-card p-5 shadow-card">
          <h2 className="font-semibold text-sm flex items-center gap-1.5 mb-2.5">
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
          <h2 className="font-semibold text-sm flex items-center gap-1.5 mb-2.5">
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
      <p className="text-xs text-text-secondary text-center">
        📸 <strong>Photo tips:</strong> good lighting, shoot straight-on, keep the whole board in frame, avoid glare.
      </p>
    </div>
  );
}
