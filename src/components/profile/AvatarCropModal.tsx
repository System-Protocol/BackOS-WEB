"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

const OUTPUT_SIZE = 480;
const VIEWPORT_SIZE = 320;

/**
 * A minimal, dependency-free avatar cropper: the chosen image is drawn on a canvas inside a fixed
 * circular viewport, the person drags to pan and uses the slider to zoom, and "Save" exports
 * exactly what's inside that circle as a square PNG Blob - no external cropping library needed
 * for something this contained.
 */
export function AvatarCropModal({
  file,
  onCancel,
  onCropped,
}: {
  file: File;
  onCancel: () => void;
  onCropped: (blob: Blob) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [minZoom, setMinZoom] = useState(1);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  // Loads the file into an <img> once, and picks the zoom level that exactly covers the viewport
  // (so the crop circle is never left showing blank canvas around the image).
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      const coverZoom = VIEWPORT_SIZE / Math.min(img.width, img.height);
      setMinZoom(coverZoom);
      setZoom(coverZoom);
      setOffset({ x: 0, y: 0 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = VIEWPORT_SIZE;
    canvas.height = VIEWPORT_SIZE;
    ctx.clearRect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE);

    const drawWidth = img.width * zoom;
    const drawHeight = img.height * zoom;
    const x = (VIEWPORT_SIZE - drawWidth) / 2 + offset.x;
    const y = (VIEWPORT_SIZE - drawHeight) / 2 + offset.y;
    ctx.drawImage(img, x, y, drawWidth, drawHeight);

    // Dim everything outside the circular crop area so it's clear what will actually be kept.
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.beginPath();
    ctx.rect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE);
    ctx.arc(VIEWPORT_SIZE / 2, VIEWPORT_SIZE / 2, VIEWPORT_SIZE / 2, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.restore();
  }, [zoom, offset]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Keeps the image from being dragged/zoomed far enough that the circle would show blank canvas.
  const clampOffset = useCallback(
    (next: { x: number; y: number }, currentZoom: number) => {
      const img = imageRef.current;
      if (!img) return next;
      const drawWidth = img.width * currentZoom;
      const drawHeight = img.height * currentZoom;
      const maxX = Math.max(0, (drawWidth - VIEWPORT_SIZE) / 2);
      const maxY = Math.max(0, (drawHeight - VIEWPORT_SIZE) / 2);
      return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) };
    },
    [],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
    dragState.current = { startX: e.clientX, startY: e.clientY, originX: offset.x, originY: offset.y };
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    setOffset(clampOffset({ x: dragState.current.originX + dx, y: dragState.current.originY + dy }, zoom));
  };
  const handlePointerUp = () => {
    dragState.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev, nextZoom));
  };

  const handleSave = () => {
    const img = imageRef.current;
    if (!img) return;

    // Redraws at full OUTPUT_SIZE resolution (rather than exporting the small on-screen canvas)
    // so the saved avatar isn't limited to the viewport's own pixel size.
    const output = document.createElement("canvas");
    output.width = OUTPUT_SIZE;
    output.height = OUTPUT_SIZE;
    const ctx = output.getContext("2d");
    if (!ctx) return;

    const scale = OUTPUT_SIZE / VIEWPORT_SIZE;
    const drawWidth = img.width * zoom * scale;
    const drawHeight = img.height * zoom * scale;
    const x = (OUTPUT_SIZE - drawWidth) / 2 + offset.x * scale;
    const y = (OUTPUT_SIZE - drawHeight) / 2 + offset.y * scale;

    ctx.save();
    ctx.beginPath();
    ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    ctx.restore();

    output.toBlob((blob) => {
      if (blob) onCropped(blob);
    }, "image/png");
  };

  return (
    <Modal isOpen onClose={onCancel} title="Adjust your photo">
      <div className="flex flex-col items-center gap-4">
        <canvas
          ref={canvasRef}
          width={VIEWPORT_SIZE}
          height={VIEWPORT_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="cursor-move touch-none rounded-md border border-border-default"
        />
        <p className="text-xs text-text-muted">Drag to reposition, use the slider to zoom.</p>
        <input
          type="range"
          min={minZoom}
          max={minZoom * 4}
          step={minZoom / 100}
          value={zoom}
          onChange={(e) => handleZoomChange(Number(e.target.value))}
          className="w-full max-w-xs"
          aria-label="Zoom"
        />
        <div className="flex justify-end gap-2 self-stretch">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            Save photo
          </Button>
        </div>
      </div>
    </Modal>
  );
}
