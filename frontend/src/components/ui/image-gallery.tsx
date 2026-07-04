import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
  Plus,
  X,
  ImageIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog';

interface ImageItem {
  url: string;
  name?: string;
  id?: string;
}

interface ImageGalleryProps {
  images: ImageItem[];
  onAdd?: (files: FileList) => void;
  onDelete?: (id: string) => void;
  readonly?: boolean;
}

export function ImageGallery({
  images,
  onAdd,
  onDelete,
  readonly = false,
}: ImageGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (lightboxIndex !== null && images.length > 0) {
      setLightboxIndex((lightboxIndex + 1) % images.length);
    }
  };

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (lightboxIndex !== null && images.length > 0) {
      setLightboxIndex((lightboxIndex - 1 + images.length) % images.length);
    }
  };

  const handleKeyDown = React.useCallback(
    (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      if (e.key === 'ArrowRight') {
        setLightboxIndex((lightboxIndex + 1) % images.length);
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((lightboxIndex - 1 + images.length) % images.length);
      } else if (e.key === 'Escape') {
        closeLightbox();
      }
    },
    [lightboxIndex, images.length],
  );

  React.useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleDeleteConfirm = () => {
    if (deleteId && onDelete) {
      onDelete(deleteId);
    }
    setDeleteId(null);
  };

  const handleAddClick = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length && onAdd) {
      onAdd(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {images.map((image, index) => (
          <div
            key={image.id || index}
            className="group relative aspect-square rounded-lg overflow-hidden border bg-muted cursor-pointer"
            onClick={() => openLightbox(index)}
          >
            <img
              src={image.url}
              alt={image.name || `Image ${index + 1}`}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
            {!readonly && onDelete && image.id && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteId(image.id!);
                }}
                className="absolute top-2 right-2 rounded-full bg-background/80 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-background"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </button>
            )}
            {image.name && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                <p className="text-xs text-white truncate">{image.name}</p>
              </div>
            )}
          </div>
        ))}
        {!readonly && onAdd && (
          <button
            type="button"
            onClick={handleAddClick}
            className="aspect-square rounded-lg border-2 border-dashed border-muted-foreground/25 flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground transition-colors"
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleInputChange}
              className="hidden"
            />
            <Plus className="h-8 w-8" />
            <span className="text-xs font-medium">Ajouter</span>
          </button>
        )}
      </div>

      {images.length === 0 && !readonly && !onAdd && (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 p-12 text-muted-foreground">
          <ImageIcon className="h-10 w-10 mb-2" />
          <p className="text-sm">Aucune image</p>
        </div>
      )}

      {lightboxIndex !== null && images[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute top-4 right-4 rounded-full bg-background/10 p-2 text-white hover:bg-background/30 transition-colors z-10"
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-background/10 p-2 text-white hover:bg-background/30 transition-colors z-10"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                onClick={goNext}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-background/10 p-2 text-white hover:bg-background/30 transition-colors z-10"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          <div className="flex flex-col items-center max-h-full max-w-full p-4">
            <img
              src={images[lightboxIndex].url}
              alt={images[lightboxIndex].name || `Image ${lightboxIndex + 1}`}
              className="max-h-[80vh] max-w-full object-contain rounded-lg"
            />
            {images.length > 1 && (
              <div className="flex items-center gap-2 mt-4">
                {images.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxIndex(idx);
                    }}
                    className={cn(
                      'h-12 w-16 rounded border-2 overflow-hidden transition-all',
                      idx === lightboxIndex
                        ? 'border-primary opacity-100'
                        : 'border-transparent opacity-60 hover:opacity-80',
                    )}
                  >
                    <img
                      src={img.url}
                      alt={img.name || `Miniature ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
            {images[lightboxIndex].name && (
              <p className="text-sm text-white/80 mt-2 text-center">
                {images[lightboxIndex].name}
              </p>
            )}
            <p className="text-xs text-white/50 mt-1">
              {lightboxIndex + 1} / {images.length}
            </p>
          </div>
        </div>
      )}

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer l'image</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer cette image ? Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
