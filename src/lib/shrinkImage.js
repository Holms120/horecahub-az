// Largest photo a user may pick. The storage buckets accept less (5 MB listings,
// 2 MB avatars); shrinkImage brings the file under that before upload.
export const MAX_PHOTO_MB = 15

const MAX_SIDE = 1600
const SKIP_BELOW = 300 * 1024

// Shrinks a photo in the browser before upload. JPEG because every consumer
// (link previews, Instagram) accepts it. Returns the original on any problem.
export async function shrinkImage(file) {
  if (file.size < SKIP_BELOW) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}
