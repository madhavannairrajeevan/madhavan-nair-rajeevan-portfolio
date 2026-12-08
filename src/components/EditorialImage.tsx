import { useState } from 'react';

export function EditorialImage({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[16/10]',
  className = '',
}: {
  src?: string | null;
  alt: string;
  caption?: string;
  aspectClass?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`m-0 ${className}`}>
      <div
        className={`relative overflow-hidden border border-[#E5E0D5] bg-[#ECE8DF] ${aspectClass}`}
      >
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 ease-out"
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
      {caption && (
        <figcaption className="mt-2.5 text-xs leading-relaxed text-[#4A5B68]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
