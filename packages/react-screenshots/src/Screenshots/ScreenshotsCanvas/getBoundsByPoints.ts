import type { Bounds, Point } from '../types';

export default function getBoundsByPoints(
  { x: x1, y: y1 }: Point,
  { x: x2, y: y2 }: Point,
  bounds: Bounds,
  width: number,
  height: number,
  resizeOrMove: string,
): Bounds {
  // 交换值
  if (x1 > x2) {
    [x1, x2] = [x2, x1];
  }

  if (y1 > y2) {
    [y1, y2] = [y2, y1];
  }

  // 把图形限制在元素里面
  if (x1 < 0) {
    x1 = 0;
    if (resizeOrMove === 'move') {
      x2 = bounds.width;
    }
  }

  if (x2 > width) {
    x2 = width;
    if (resizeOrMove === 'move') {
      x1 = x2 - bounds.width;
    }
  }

  if (y1 < 0) {
    y1 = 0;
    if (resizeOrMove === 'move') {
      y2 = bounds.height;
    }
  }

  if (y2 > height) {
    y2 = height;
    if (resizeOrMove === 'move') {
      y1 = y2 - bounds.height;
    }
  }

  const rx1 = Math.round(x1);
  const ry1 = Math.round(y1);
  const rx2 = Math.round(x2);
  const ry2 = Math.round(y2);

  return {
    x: rx1,
    y: ry1,
    width: Math.max(rx2 - rx1, 1),
    height: Math.max(ry2 - ry1, 1),
  };
}
