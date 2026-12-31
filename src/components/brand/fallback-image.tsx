"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

/**
 * A drop-in replacement for next/image that never shows a broken picture.
 * Photos normally go through Vercel's image optimizer (smaller, faster). When the optimizer refuses (its monthly free allowance is used up, or it
 * is down) the browser gets an error instead of the picture; this component then switches to the original photo, so shoppers still see it.
 * It also catches a photo that had already failed before the page finished loading (the usual case for the first photos on a page).
 */
export function FallbackImage(props: ImageProps) {
  const [raw, setRaw] = useState(false);
  const { onError, unoptimized, ...rest } = props;
  const fallBack = () => { if (!unoptimized) setRaw(true); };
  return (
    // eslint-disable-next-line jsx-a11y/alt-text -- the alt text arrives in `props`
    <Image
      {...rest}
      unoptimized={unoptimized || raw}
      onError={(e) => { fallBack(); onError?.(e); }}
      ref={(el) => { if (el && el.complete && el.naturalWidth === 0 && !unoptimized && !raw) queueMicrotask(fallBack); }}
    />
  );
}
