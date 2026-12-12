import { useState, type ReactNode } from 'react';

function inferDimensions(aspectClass: string): { width: number; height: number } {
  if (aspectClass.includes('aspect-square')) return { width: 800, height: 800 };
  if (aspectClass.includes('aspect-[16/9]')) return { width: 1600, height: 900 };
  if (aspectClass.includes('aspect-[4/3]')) return { width: 1200, height: 900 };
  return { width: 1600, height: 1000 };
}

const BUNDLED_IMAGES = import.meta.glob(
  ['/src/assets/images/*', '/src/assets/placeholder-portrait.svg'],
  {
    eager: true,
    import: 'default',
  }
) as Record<string, string>;

export function resolveEditorialImageUrl(src?: string | null): string | null {
  if (!src || src.startsWith('/assets/aistudio/')) return null;
  if (src === '/src/assets/placeholder-portrait.svg' && BUNDLED_IMAGES['/src/assets/images/citations.jpg']) {
    return BUNDLED_IMAGES['/src/assets/images/citations.jpg'];
  }
  if (BUNDLED_IMAGES[src]) {
    return BUNDLED_IMAGES[src];
  }
  if (/\.jpg$/i.test(src)) {
    const webpCandidate = src.replace(/\.jpg$/i, '.webp');
    if (BUNDLED_IMAGES[webpCandidate]) {
      return BUNDLED_IMAGES[webpCandidate];
    }
  }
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
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveEditorialImageUrl(src);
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
            src={resolvedSrc}
            alt={alt}
            width={imgWidth}
            height={imgHeight}
            referrerPolicy="no-referrer"
            loading={priority ? undefined : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            onError={() => setFailed(true)}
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
