import { type PixelCrop } from 'react-image-crop';

/**
 * Takes an image element and a crop object, then draws a red bounding box
 * over the original image at the crop coordinates instead of cropping the image itself.
 * This simulates the automated AI highlights for manual bugs.
 */
export async function getHighlightedImg(
  imageSrc: string,
  pixelCrop: PixelCrop,
  fileName = 'highlighted-evidence.png'
): Promise<File> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  // Set canvas dimensions to match the original image
  canvas.width = image.width;
  canvas.height = image.height;

  // Draw the original image
  ctx.drawImage(image, 0, 0);

  // If there's a valid crop, draw a red rectangle over it
  if (pixelCrop.width && pixelCrop.height) {
    // Styling matching the AI annotations
    ctx.strokeStyle = '#ef4444'; // Tailwind text-red
    ctx.lineWidth = Math.max(3, Math.round(image.width * 0.005)); // Scale stroke width slightly
    ctx.lineJoin = 'round';
    
    // Draw the box
    ctx.strokeRect(pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height);
    
    // Optional: Draw a subtle semi-transparent background to make the box pop
    ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
    ctx.fillRect(pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height);
  }

  // Convert canvas to File
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Canvas is empty'));
        return;
      }
      const file = new File([blob], fileName, { type: 'image/png' });
      resolve(file);
    }, 'image/png');
  });
}

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', (error) => reject(error));
    image.setAttribute('crossOrigin', 'anonymous'); // Needed to avoid CORS issues on linked images
    image.src = url;
  });
}
