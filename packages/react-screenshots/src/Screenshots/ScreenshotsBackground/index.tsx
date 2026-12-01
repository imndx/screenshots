import type { ReactElement, PointerEvent as ReactPointerEvent } from "react";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import useBounds from "../hooks/useBounds";
import useStore from "../hooks/useStore";
import ScreenshotsMagnifier from "../ScreenshotsMagnifier";
import type { Bounds, Point, Position } from "../types";
import getBoundsByPoints from "./getBoundsByPoints";
import "./index.less";

// 窗口过小（例如被裁剪到屏幕边缘只剩一条）时不参与吸附
const MIN_WINDOW_SIZE = 8;

/**
 * 按 Z-order（从前到后）查找包含该点的窗口，并裁剪到画布范围内；
 * 没有命中任何窗口时，返回整个画布（即整屏），与微信行为一致。
 */
function findWindowAtPoint(
  windows: Bounds[],
  point: Point,
  width: number,
  height: number
): Bounds | null {
  if (!windows.length) {
    return null;
  }
  for (const win of windows) {
    if (
      point.x < win.x ||
      point.y < win.y ||
      point.x >= win.x + win.width ||
      point.y >= win.y + win.height
    ) {
      continue;
    }
    const x1 = Math.max(0, win.x);
    const y1 = Math.max(0, win.y);
    const x2 = Math.min(width, win.x + win.width);
    const y2 = Math.min(height, win.y + win.height);
    if (x2 - x1 < MIN_WINDOW_SIZE || y2 - y1 < MIN_WINDOW_SIZE) {
      continue;
    }
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  }
  return { x: 0, y: 0, width, height };
}

export default memo(function ScreenshotsBackground(): ReactElement | null {
  const { url, image, width, height, windows } = useStore();
  const [bounds, boundsDispatcher] = useBounds();

  const elRef = useRef<HTMLDivElement>(null);
  const pointRef = useRef<Point | null>(null);
  // 用来判断鼠标是否移动过
  // 如果没有移动过位置，则pointerup时不更新
  const isMoveRef = useRef<boolean>(false);
  const [position, setPosition] = useState<Position | null>(null);

  const windowsRef = useRef(windows);
  windowsRef.current = windows;
  const sizeRef = useRef({ width, height });
  sizeRef.current = { width, height };

  const updateBounds = useCallback(
    (p1: Point, p2: Point) => {
      if (!elRef.current) {
        return;
      }
      const { x, y } = elRef.current.getBoundingClientRect();

      boundsDispatcher.set(
        getBoundsByPoints(
          {
            x: p1.x - x,
            y: p1.y - y,
          },
          {
            x: p2.x - x,
            y: p2.y - y,
          },
          width,
          height
        )
      );
    },
    [width, height, boundsDispatcher]
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      // e.button 鼠标左键
      if (pointRef.current || bounds || e.button !== 0) {
        return;
      }
      pointRef.current = {
        x: e.clientX,
        y: e.clientY,
      };
      isMoveRef.current = false;
    },
    [bounds]
  );

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (elRef.current) {
        const rect = elRef.current.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientY < rect.top ||
          e.clientX > rect.right ||
          e.clientY > rect.bottom
        ) {
          setPosition(null);
        } else {
          setPosition({
            x: e.clientX - rect.x,
            y: e.clientY - rect.y,
          });
        }
      }

      if (!pointRef.current) {
        return;
      }
      // 轻微抖动不算拖动，避免单击选窗口时被误判为框选
      if (
        !isMoveRef.current &&
        Math.abs(e.clientX - pointRef.current.x) < 3 &&
        Math.abs(e.clientY - pointRef.current.y) < 3
      ) {
        return;
      }
      updateBounds(pointRef.current, {
        x: e.clientX,
        y: e.clientY,
      });
      isMoveRef.current = true;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointRef.current) {
        return;
      }

      if (isMoveRef.current) {
        updateBounds(pointRef.current, {
          x: e.clientX,
          y: e.clientY,
        });
      } else if (elRef.current) {
        // 单击未拖动：选中鼠标下的窗口
        const rect = elRef.current.getBoundingClientRect();
        const target = findWindowAtPoint(
          windowsRef.current,
          { x: e.clientX - rect.x, y: e.clientY - rect.y },
          sizeRef.current.width,
          sizeRef.current.height
        );
        if (target) {
          boundsDispatcher.set(target);
        }
      }
      pointRef.current = null;
      isMoveRef.current = false;
    };

    // 鼠标移出当前窗口（例如多显示器下移到其他屏幕）时，隐藏放大镜和窗口高亮
    const onPointerLeave = () => {
      setPosition(null);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave
      );
    };
  }, [updateBounds, boundsDispatcher]);

  useLayoutEffect(() => {
    if (!image || bounds) {
      // 重置位置
      setPosition(null);
    }
  }, [image, bounds]);

  // 没有加载完不显示图片
  if (!url || !image) {
    return null;
  }

  const hoverWindow =
    position && !bounds
      ? findWindowAtPoint(windows, position, width, height)
      : null;

  return (
    <div
      ref={elRef}
      className="screenshots-background"
      onPointerDown={onPointerDown}
    >
      <img className="screenshots-background-image" src={url} />
      <div className="screenshots-background-mask" />
      {hoverWindow && (
        <div
          className="screenshots-background-window"
          style={{
            left: hoverWindow.x,
            top: hoverWindow.y,
            width: hoverWindow.width,
            height: hoverWindow.height,
          }}
        >
          <img
            className="screenshots-background-window-image"
            src={url}
            style={{
              width,
              height,
              transform: `translate(${-hoverWindow.x}px, ${-hoverWindow.y}px)`,
            }}
          />
        </div>
      )}
      {position && !bounds && (
        <ScreenshotsMagnifier x={position?.x} y={position?.y} />
      )}
    </div>
  );
});
