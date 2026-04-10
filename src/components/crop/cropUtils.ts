export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type HandleZone =
  | 'tl' | 'tr' | 'bl' | 'br'
  | 'top' | 'bottom' | 'left' | 'right'
  | 'center'
  | null;

const CORNER_TOUCH = 32; // px — corner handle touch zone radius
const EDGE_TOUCH = 20;   // px — edge handle touch zone width
export const MIN_CROP_SIZE = 60;

/**
 * Detect which handle zone a touch falls in, given container-relative coords.
 */
export function detectHandleZone(relX: number, relY: number, box: CropBox): HandleZone {
  const { x, y, width, height } = box;

  const nearLeft   = relX >= x - EDGE_TOUCH && relX <= x + CORNER_TOUCH;
  const nearRight  = relX >= x + width - CORNER_TOUCH && relX <= x + width + EDGE_TOUCH;
  const nearTop    = relY >= y - EDGE_TOUCH && relY <= y + CORNER_TOUCH;
  const nearBottom = relY >= y + height - CORNER_TOUCH && relY <= y + height + EDGE_TOUCH;
  const inCenterX  = relX > x + CORNER_TOUCH && relX < x + width - CORNER_TOUCH;
  const inCenterY  = relY > y + CORNER_TOUCH && relY < y + height - CORNER_TOUCH;

  if (nearLeft  && nearTop)    return 'tl';
  if (nearRight && nearTop)    return 'tr';
  if (nearLeft  && nearBottom) return 'bl';
  if (nearRight && nearBottom) return 'br';
  if (nearLeft  && inCenterY)  return 'left';
  if (nearRight && inCenterY)  return 'right';
  if (nearTop   && inCenterX)  return 'top';
  if (nearBottom && inCenterX) return 'bottom';
  if (inCenterX && inCenterY)  return 'center';
  return null;
}

/**
 * Apply (dx, dy) delta to a crop box for the given handle zone.
 * Enforces minimum size and clamps to container bounds.
 */
export function applyDeltaToCropBox(
  zone: HandleZone,
  startBox: CropBox,
  dx: number,
  dy: number,
  bounds: { width: number; height: number },
): CropBox {
  if (!zone) return startBox;

  let { x, y, width, height } = startBox;

  switch (zone) {
    case 'tl':     x += dx; y += dy; width -= dx; height -= dy; break;
    case 'tr':              y += dy; width += dx; height -= dy; break;
    case 'bl':     x += dx;          width -= dx; height += dy; break;
    case 'br':                        width += dx; height += dy; break;
    case 'left':   x += dx;          width -= dx;               break;
    case 'right':                     width += dx;               break;
    case 'top':             y += dy;               height -= dy; break;
    case 'bottom':                                 height += dy; break;
    case 'center': x += dx; y += dy;                             break;
  }

  // Enforce minimum size — push the anchor edge back if needed
  if (width < MIN_CROP_SIZE) {
    if (zone === 'tl' || zone === 'bl' || zone === 'left') {
      x = startBox.x + startBox.width - MIN_CROP_SIZE;
    }
    width = MIN_CROP_SIZE;
  }
  if (height < MIN_CROP_SIZE) {
    if (zone === 'tl' || zone === 'tr' || zone === 'top') {
      y = startBox.y + startBox.height - MIN_CROP_SIZE;
    }
    height = MIN_CROP_SIZE;
  }

  // Clamp to container bounds
  x = Math.max(0, x);
  y = Math.max(0, y);
  if (x + width > bounds.width) {
    if (zone === 'center') x = bounds.width - width;
    else width = bounds.width - x;
  }
  if (y + height > bounds.height) {
    if (zone === 'center') y = bounds.height - height;
    else height = bounds.height - y;
  }
  // Re-clamp origin after edge adjustments
  x = Math.max(0, x);
  y = Math.max(0, y);

  return { x, y, width, height };
}

/**
 * Default crop box — 80% of container, centered.
 */
export function getDefaultCropBox(containerWidth: number, containerHeight: number): CropBox {
  const marginX = containerWidth * 0.1;
  const marginY = containerHeight * 0.1;
  return {
    x: marginX,
    y: marginY,
    width: containerWidth - 2 * marginX,
    height: containerHeight - 2 * marginY,
  };
}

/**
 * Convert a crop box in container-pixel coordinates to actual image pixel coordinates.
 * Accounts for `resizeMode="contain"` letterboxing.
 */
export function containerCropToImageCrop(
  cropBox: CropBox,
  containerLayout: { width: number; height: number },
  imageDimensions: { width: number; height: number },
): { originX: number; originY: number; width: number; height: number } {
  const { width: cW, height: cH } = containerLayout;
  const { width: iW, height: iH } = imageDimensions;

  const imageAspect     = iW / iH;
  const containerAspect = cW / cH;

  let renderedW: number;
  let renderedH: number;
  let offsetX: number;
  let offsetY: number;

  if (imageAspect > containerAspect) {
    // letterbox top/bottom
    renderedW = cW;
    renderedH = cW / imageAspect;
    offsetX   = 0;
    offsetY   = (cH - renderedH) / 2;
  } else {
    // letterbox left/right
    renderedH = cH;
    renderedW = cH * imageAspect;
    offsetX   = (cW - renderedW) / 2;
    offsetY   = 0;
  }

  const scaleX = iW / renderedW;
  const scaleY = iH / renderedH;

  const originX = Math.max(0, Math.round((cropBox.x - offsetX) * scaleX));
  const originY = Math.max(0, Math.round((cropBox.y - offsetY) * scaleY));
  const width   = Math.min(iW - originX, Math.max(1, Math.round(cropBox.width  * scaleX)));
  const height  = Math.min(iH - originY, Math.max(1, Math.round(cropBox.height * scaleY)));

  return { originX, originY, width, height };
}
