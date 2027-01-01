import { useState } from 'react'
import { resizedUrl } from '../lib/imageUrl'

// An <img> that asks for a resized copy and falls back to the original file
// if the optimizer refuses (monthly quota, unsupported file, local preview).
export default function Photo({ src, widths, sizes, ...rest }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const small = failedSrc === src ? null : resizedUrl(src, widths[0])

  if (!small) return <img src={src} {...rest} />
  return (
    <img
      srcSet={widths.map(w => `${resizedUrl(src, w)} ${w}w`).join(', ')}
      sizes={sizes}
      src={small}
      onError={() => setFailedSrc(src)}
      {...rest}
    />
  )
}
