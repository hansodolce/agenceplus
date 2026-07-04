import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Download, Printer, X, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

interface PdfPreviewProps {
  url: string;
  title?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PdfPreview({ url, title, open, onOpenChange }: PdfPreviewProps) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);

  const handleDownload = () => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = title || 'document.pdf';
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handlePrint = () => {
    try {
      iframeRef.current?.contentWindow?.print();
    } catch {
      window.open(url, '_blank');
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            'fixed inset-0 z-50 bg-black/80',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            'fixed left-[50%] top-[50%] z-50 w-full max-w-6xl h-[90vh] translate-x-[-50%] translate-y-[-50%]',
            'bg-background shadow-lg duration-200',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]',
            'sm:rounded-lg',
          )}
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <h2 className="text-sm font-semibold truncate">
                {title || 'Aperçu du document'}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDownload}
                title="Télécharger"
              >
                <Download className="h-4 w-4" />
                <span className="ml-2 hidden sm:inline">Télécharger</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrint}
                title="Imprimer"
              >
                <Printer className="h-4 w-4" />
                <span className="ml-2 hidden sm:inline">Imprimer</span>
              </Button>
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="sm">
                  <X className="h-4 w-4" />
                  <span className="sr-only">Fermer</span>
                </Button>
              </DialogPrimitive.Close>
            </div>
          </div>

          <div className="flex-1 h-[calc(90vh-57px)]">
            <iframe
              ref={iframeRef}
              src={url}
              title={title || 'Aperçu PDF'}
              className="h-full w-full"
              style={{ border: 'none' }}
            />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
