import { useEffect, useRef, useState, type ReactNode } from 'react';

function inferDimensions(aspectClass: string): { width: number; height: number } {
  if (aspectClass.includes('aspect-square')) return { width: 800, height: 800 };
  if (aspectClass.includes('aspect-[16/9]')) return { width: 1600, height: 900 };
  if (aspectClass.includes('aspect-[4/3]')) return { width: 1200, height: 900 };
  return { width: 1600, height: 1000 };
}

export function resolveEditorialImageUrl(src?: string | null): string | null {
  if (!src || src.startsWith('/assets/aistudio/') || src.startsWith('/src/assets/')) return null;
  return src;
}

export function EditorialImage({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[16/10]',
  className = '',
  imgClassName = '',
  captionClassName = 'mt-2.5 text-xs leading-relaxed text-[#4A5B68]',
  bordered = true,
  width,
  height,
  priority = false,
  fallbackSrc,
}: {
  src?: string | null;
  alt: string;
  caption?: ReactNode;
  aspectClass?: string;
  className?: string;
  imgClassName?: string;
  captionClassName?: string;
  bordered?: boolean;
  width?: number;
  height?: number;
  priority?: boolean;
  fallbackSrc?: string | null;
}) {
  const [usedFallback, setUsedFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const primarySrc = resolveEditorialImageUrl(src);
  const resolvedFallback = resolveEditorialImageUrl(fallbackSrc);
  const resolvedSrc = usedFallback && resolvedFallback ? resolvedFallback : primarySrc;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      if (!usedFallback && resolvedFallback && resolvedSrc !== resolvedFallback) {
        setUsedFallback(true);
      } else {
        setFailed(true);
      }
    }
  }, [resolvedSrc, resolvedFallback, usedFallback]);
  const inferred = inferDimensions(aspectClass);
  const imgWidth = width ?? inferred.width;
  const imgHeight = height ?? inferred.height;

  return (
    <figure className={`m-0 ${className}`}>
      <div
        className={`relative overflow-hidden ${bordered ? 'border border-[#E5E0D5] ' : ''}bg-[#ECE8DF] ${aspectClass}`}
      >
        {resolvedSrc && !failed ? (
          <img
            ref={imgRef}
            src={resolvedSrc}
            alt={alt}
            width={imgWidth}
            height={imgHeight}
            referrerPolicy="no-referrer"
            loading={priority ? undefined : 'lazy'}
            decoding={priority ? 'sync' : 'async'}
            fetchPriority={priority ? 'high' : undefined}
            onError={() => {
              if (!usedFallback && resolvedFallback && resolvedSrc !== resolvedFallback) {
                setUsedFallback(true);
              } else {
                setFailed(true);
              }
            }}
            className={`h-full w-full object-cover transition-transform duration-300 ease-out ${imgClassName}`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EFECE4] via-[#E6E2D8] to-[#DCE3E2] p-6 text-center">
            <svg
              className="mb-3 h-8 w-8 text-[#0F5C5E]/55"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
            <span className="font-serif text-sm text-[#4A5B68]">{alt}</span>
          </div>
        )}
      </div>
      {caption && <figcaption className={captionClassName}>{caption}</figcaption>}
    </figure>
  );
}
