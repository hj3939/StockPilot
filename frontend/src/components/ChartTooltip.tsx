import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type TooltipDetail = { label: string; value: string };
type Props = { label: string; details: TooltipDetail[]; children: ReactNode };
type Position = { top: number; left: number };

export default function ChartTooltip({ label, details, children }: Props) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Position>({ top: 0, left: 0 });
  const accessibleDetails = details.map(detail => `${detail.label}: ${detail.value}`).join(". ");

  function cancelClose() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, 140);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const anchor = triggerRef.current?.getBoundingClientRect();
      const tooltip = tooltipRef.current?.getBoundingClientRect();
      if (!anchor || !tooltip) return;
      const margin = 8;
      const top = anchor.top - tooltip.height - margin >= margin
        ? anchor.top - tooltip.height - margin
        : Math.min(anchor.bottom + margin, window.innerHeight - tooltip.height - margin);
      const left = Math.max(
        margin,
        Math.min(anchor.left + anchor.width / 2 - tooltip.width / 2, window.innerWidth - tooltip.width - margin),
      );
      setPosition({ top, left });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !triggerRef.current?.contains(event.target) && !tooltipRef.current?.contains(event.target)) {
        cancelClose();
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        cancelClose();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  useEffect(() => () => cancelClose(), []);

  return <span className="chart-tooltip-root">
    <button
      ref={triggerRef}
      className="chart-tooltip-trigger"
      type="button"
      aria-label={`${label}. ${accessibleDetails}`}
      aria-describedby={open ? id : undefined}
      aria-expanded={open}
      onPointerEnter={event => { if (event.pointerType === "mouse") { cancelClose(); setOpen(true); } }}
      onPointerLeave={event => { if (event.pointerType === "mouse") scheduleClose(); }}
      onFocus={() => { cancelClose(); setOpen(true); }}
      onBlur={scheduleClose}
      onClick={() => { cancelClose(); setOpen(true); }}
    >
      {children}
    </button>
    {open && createPortal(
      <div
        ref={tooltipRef}
        id={id}
        className="chart-tooltip-popup"
        role="tooltip"
        style={position}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
      >
        <strong>{label}</strong>
        <dl>{details.map(detail => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>
      </div>,
      document.body,
    )}
  </span>;
}
