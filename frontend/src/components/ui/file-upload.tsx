import * as React from 'react';
import { Upload, X, File, Image, FileText, FileArchive, FileSpreadsheet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Progress } from './progress';

interface FileWithPreview {
  file: File;
  id: string;
  progress: number;
  error?: string;
  preview?: string;
}

interface FileUploadProps {
  onUpload: (files: File[]) => Promise<void>;
  accept?: string;
  maxSize?: number;
  maxFiles?: number;
  multiple?: boolean;
  disabled?: boolean;
}

const FILE_ICONS: Record<string, React.ReactNode> = {
  'application/pdf': <FileText className="h-8 w-8 text-destructive" />,
  'application/zip': <FileArchive className="h-8 w-8 text-amber-500" />,
  'application/x-rar-compressed': <FileArchive className="h-8 w-8 text-amber-500" />,
  'application/msword': <FileText className="h-8 w-8 text-blue-500" />,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (
    <FileText className="h-8 w-8 text-blue-500" />
  ),
  'application/vnd.ms-excel': <FileSpreadsheet className="h-8 w-8 text-green-600" />,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': (
    <FileSpreadsheet className="h-8 w-8 text-green-600" />
  ),
};

function getFileIcon(file: File): React.ReactNode {
  if (file.type.startsWith('image/')) return <Image className="h-8 w-8 text-primary" />;
  return FILE_ICONS[file.type] || <File className="h-8 w-8 text-muted-foreground" />;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

let fileIdCounter = 0;
function generateFileId(): string {
  fileIdCounter += 1;
  return `file-${fileIdCounter}-${Date.now()}`;
}

export function FileUpload({
  onUpload,
  accept,
  maxSize = 10,
  maxFiles = 10,
  multiple = false,
  disabled = false,
}: FileUploadProps) {
  const [files, setFiles] = React.useState<FileWithPreview[]>([]);
  const [isDragActive, setIsDragActive] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const processFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const validFiles: FileWithPreview[] = [];

    for (const file of incoming) {
      if (files.length + validFiles.length >= maxFiles) {
        validFiles.push({
          file,
          id: generateFileId(),
          progress: 0,
          error: `Maximum ${maxFiles} fichiers`,
        });
        break;
      }

      if (maxSize && file.size > maxSize * 1024 * 1024) {
        validFiles.push({
          file,
          id: generateFileId(),
          progress: 0,
          error: `Taille max: ${maxSize} Mo`,
        });
        continue;
      }

      const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      validFiles.push({ file, id: generateFileId(), progress: 0, preview });
    }

    setFiles((prev) => [...prev, ...validFiles].slice(0, maxFiles));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (disabled) return;
    if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
  };

  const handleBrowse = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file?.preview) URL.revokeObjectURL(file.preview);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleUpload = async () => {
    if (files.length === 0 || uploading) return;
    setUploading(true);

    const toUpload = files.filter((f) => !f.error);
    for (const f of toUpload) {
      setFiles((prev) =>
        prev.map((pf) => (pf.id === f.id ? { ...pf, progress: 0 } : pf)),
      );
    }

    try {
      await onUpload(toUpload.map((f) => f.file));
      setFiles((prev) =>
        prev.map((pf) => {
          if (!pf.error) return { ...pf, progress: 100 };
          return pf;
        }),
      );
      setTimeout(() => {
        setFiles((prev) => prev.filter((f) => f.error));
      }, 2000);
    } catch {
      setFiles((prev) =>
        prev.map((pf) => {
          if (!pf.error) return { ...pf, error: 'Échec du téléchargement' };
          return pf;
        }),
      );
    } finally {
      setUploading(false);
    }
  };

  const hasFilesToUpload = files.some((f) => !f.error);

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleBrowse}
        className={cn(
          'relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors cursor-pointer',
          isDragActive
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25 hover:border-muted-foreground/50',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={handleInputChange}
          className="hidden"
        />
        <Upload className="h-10 w-10 text-muted-foreground mb-4" />
        <p className="text-sm font-medium">
          {isDragActive ? 'Déposer les fichiers ici' : 'Déposer les fichiers ici'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          ou <span className="text-primary underline underline-offset-2">Parcourir</span>
        </p>
        <p className="text-xs text-muted-foreground mt-2">
          {accept ? accept.split(',').join(', ') : 'Tous les fichiers'} &bull; Max {maxSize} Mo
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((fileItem) => (
            <div
              key={fileItem.id}
              className={cn(
                'flex items-center gap-3 rounded-lg border p-3',
                fileItem.error && 'border-destructive/50 bg-destructive/5',
              )}
            >
              {fileItem.preview ? (
                <img
                  src={fileItem.preview}
                  alt={fileItem.file.name}
                  className="h-12 w-12 rounded object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded bg-muted">
                  {getFileIcon(fileItem.file)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{fileItem.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(fileItem.file.size)}
                </p>
                {fileItem.error && (
                  <p className="text-xs text-destructive mt-1">{fileItem.error}</p>
                )}
                {!fileItem.error && fileItem.progress > 0 && fileItem.progress < 100 && (
                  <Progress value={fileItem.progress} className="mt-1 h-1.5" />
                )}
              </div>
              <button
                type="button"
                onClick={() => removeFile(fileItem.id)}
                className="rounded-full p-1 hover:bg-muted transition-colors shrink-0"
                disabled={disabled}
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          ))}
        </div>
      )}

      {hasFilesToUpload && (
        <Button onClick={handleUpload} disabled={uploading || disabled} className="w-full">
          {uploading ? (
            <>
              <span className="animate-spin mr-2">&#9696;</span>
              Téléchargement...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 mr-2" />
              Télécharger {files.filter((f) => !f.error).length} fichier
              {files.filter((f) => !f.error).length > 1 ? 's' : ''}
            </>
          )}
        </Button>
      )}
    </div>
  );
}
