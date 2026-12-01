import type { ReactElement, ReactNode, RefObject } from "react";
import {
  cloneElement,
  memo,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ScreenshotsOperationsCtx } from "../ScreenshotsOperations";
import type { Point } from "../types";
import "./index.less";

export interface ScreenshotsOptionProps {
  open?: boolean;
  content?: ReactNode;
  children: ReactElement;
}

export type Position = Point;

export enum Placement {
  Bottom = "bottom",
  Top = "top",
}

export default memo(function ScreenshotsOption({
  open,
  content,
  children,
}: ScreenshotsOptionProps): ReactElement {
  const childrenRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const operationsRect = useContext(ScreenshotsOperationsCtx);
  const [placement, setPlacement] = useState<Placement>(Placement.Bottom);
  const [position, setPosition] = useState<Position | null>(null);
  const [offsetX, setOffsetX] = useState<number>(0);

  const getPopoverEl = () => {
    if (!popoverRef.current) {
      popoverRef.current = document.createElement("div");
    }
    return popoverRef.current;
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: getPopoverEl only cares about popoverRef
  useEffect(() => {
    const $el = getPopoverEl();
    if (open) {
      document.body.appendChild($el);
    }
    return () => {
      $el.remove();
    };
  }, [open]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (
      !open ||
      !operationsRect ||
      !childrenRef.current ||
      !contentRef.current
    ) {
      return;
    }

    const childrenRect = childrenRef.current.getBoundingClientRect();
    const contentRect = contentRef.current.getBoundingClientRect();
    const gap = 10;

    let currentPlacement = Placement.Bottom;
    let x = childrenRect.left + childrenRect.width / 2;
    let y = operationsRect.y + operationsRect.height + gap;
    let currentOffsetX = 0;

    // 水平方向限制在工具栏范围内，同时用 offsetX 让小箭头继续指回当前按钮中心
    if (x + contentRect.width / 2 > operationsRect.x + operationsRect.width) {
      const ox = x;
      x = operationsRect.x + operationsRect.width - contentRect.width / 2;
      currentOffsetX = ox - x;
    }

    if (x - contentRect.width / 2 < operationsRect.x) {
      const ox = x;
      x = operationsRect.x + contentRect.width / 2;
      currentOffsetX = ox - x;
    }

    // 垂直方向优先放工具栏下方（留出 gap 间距），下方放不下则翻转到上方
    if (y + contentRect.height > window.innerHeight) {
      currentPlacement = Placement.Top;
      y = operationsRect.y - contentRect.height - gap;
    }

    if (y < 0) {
      currentPlacement = Placement.Bottom;
      y = operationsRect.y + operationsRect.height + gap;
    }

    if (currentPlacement !== placement) {
      setPlacement(currentPlacement);
    }
    if (!position || Math.abs(position.x - x) > 0.5 || Math.abs(position.y - y) > 0.5) {
      setPosition({
        x,
        y,
      });
    }

    if (Math.abs(currentOffsetX - offsetX) > 0.5) {
      setOffsetX(currentOffsetX);
    }
  });

  return (
    <>
      {cloneElement(
        children as ReactElement<{ ref: RefObject<HTMLDivElement | null> }>,
        {
          ref: childrenRef,
        }
      )}
      {open &&
        content &&
        createPortal(
          <div
            ref={contentRef}
            className="screenshots-option"
            style={{
              visibility: position ? "visible" : "hidden",
              left: position?.x ?? 0,
              top: position?.y ?? 0,
            }}
            data-placement={placement}
          >
            <div className="screenshots-option-container">{content}</div>
            <div
              className="screenshots-option-arrow"
              style={{ marginLeft: offsetX }}
            />
          </div>,
          getPopoverEl()
        )}
    </>
  );
});
