import React, { useState } from 'react';
import fallbackImage from '../assets/resort-image-fallback.svg';

export default function ImageWithFallback({ src, alt = '', ...props }) {
  const [failedSource, setFailedSource] = useState('');
  const image = !src || failedSource === src ? fallbackImage : src;

  return <img
    {...props}
    src={image}
    alt={alt}
    onError={() => setFailedSource(src || '')}
  />;
}
