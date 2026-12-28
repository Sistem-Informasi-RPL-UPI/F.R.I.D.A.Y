import clsx from 'clsx';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Button } from '../ui';
import type {
  BookableRoom,
  BuildingConfig,
  CourtyardSlot,
  FloorPlanLayout,
} from './campusBuildings';

import {
  type DoorEdge,
  FloorPlanRoomSlot,
  CourtyardNonBookableSlot,
} from './FloorPlanSlots';

export interface FloorPlanViewerProps {
  building: BuildingConfig;
  floorNumber: number;
  layout: FloorPlanLayout;
  rooms: readonly BookableRoom[];
  occupiedRoomIds: ReadonlySet<number>;
  roomSessionCountById?: ReadonlyMap<string, number>;
  restrictedRoomIds?: ReadonlySet<string>;
  restrictionLabel?: string;
  selectedRoomId: string | null;
  selectedRoomIds?: ReadonlySet<string>;
  hoveredRoomId: string | null;
  onHoverRoom: (roomId: string | null) => void;
  onSelectRoom: (room: BookableRoom) => void;
  onDeselectRoom?: (room: BookableRoom) => void;
  onOpenBooking: (room: BookableRoom) => void;
  headerControls?: ReactNode;
  headerSubtitle?: string;
  hideSelectedBar?: boolean;
  highlightedRoomIds?: ReadonlySet<string>;
  enableMarqueeSelect?: boolean;
  onMarqueeSelectRooms?: (rooms: BookableRoom[]) => void;
  multiSelectMode?: boolean;
}

interface FloorRoomRect {
  room: BookableRoom;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MarqueeBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MarqueeDragState {
  startClientX: number;
  startClientY: number;
  startSvgX: number;
  startSvgY: number;
  currentSvgX: number;
  currentSvgY: number;
  active: boolean;
}

const MARQUEE_ACTIVATION_PX = 8;

function computeFloorRoomRects(
  layout: FloorPlanLayout,
  roomByCode: ReadonlyMap<string, BookableRoom>,
  restrictedRoomIds?: ReadonlySet<string>,
): FloorRoomRect[] {
  const rects: FloorRoomRect[] = [];
  const isAllowed = (room: BookableRoom | undefined): room is BookableRoom =>
    Boolean(room && !room.learningOnly && !restrictedRoomIds?.has(room.id));

  if (layout.kind === 'gedung-a') {
    for (const slot of layout.slots) {
      if (slot.kind !== 'room') continue;
      const room =
        roomByCode.get(slot.roomCode) ??
        (slot.fallbackCode ? roomByCode.get(slot.fallbackCode) : undefined);
      if (isAllowed(room)) {
        rects.push({
          room,
          x: slot.x,
          y: slot.y,
          width: slot.width,
          height: slot.height,
        });
      }
    }
    return rects;
  }

  if (layout.kind === 'single-wing') {
    const leftPositions = [32, 224];
    layout.leftWingRoomCodes.forEach((code, index) => {
      const room = roomByCode.get(code);
      if (isAllowed(room)) {
        rects.push({
          room,
          x: leftPositions[index] ?? 32,
          y: 34,
          width: 188,
          height: 176,
        });
      }
    });

    const rightPositions = [548, 740];
    layout.rightWingRoomCodes.forEach((code, index) => {
      const room = roomByCode.get(code);
      if (isAllowed(room)) {
        rects.push({
          room,
          x: rightPositions[index] ?? 548,
          y: 34,
          width: 188,
          height: 176,
        });
      }
    });
    return rects;
  }

  layout.topLeftSlots.forEach((slot, idx) => {
    if (slot.kind !== 'room') return;
    const room = roomByCode.get(slot.roomCode);
    if (isAllowed(room)) {
      rects.push({
        room,
        x: idx === 0 ? 28 : 216,
        y: 28,
        width: 182,
        height: 160,
      });
    }
  });

  if (layout.topRightSlot.kind === 'room') {
    const room = roomByCode.get(layout.topRightSlot.roomCode);
    if (isAllowed(room)) {
      rects.push({
        room,
        x: 658,
        y: 28,
        width: 274,
        height: 160,
      });
    }
  }

  if (layout.centerRoomCode) {
    const centerRoom = roomByCode.get(layout.centerRoomCode);
    if (isAllowed(centerRoom)) {
      rects.push({
        room: centerRoom,
        x: 248,
        y: 208,
        width: 464,
        height: 108,
      });
    }
  }

  const gap = 6;
  const totalFlex = layout.bottomSlots.reduce(
    (sum, slot) => sum + slot.flex,
    0,
  );
  const usableWidth = 904 - gap * (layout.bottomSlots.length - 1);
  let cursorX = 28;
  for (const slot of layout.bottomSlots) {
    const slotWidth = (slot.flex / totalFlex) * usableWidth;
    const slotX = cursorX;
    cursorX += slotWidth + gap;
    if (slot.kind !== 'room') continue;
    const room = roomByCode.get(slot.roomCode);
    if (isAllowed(room)) {
      rects.push({
        room,
        x: slotX,
        y: 336,
        width: slotWidth,
        height: 180,
      });
    }
  }

  return rects;
}

function rectsIntersect(a: MarqueeBox, b: MarqueeBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function FloorPlanViewer({
  building,
  floorNumber,
  layout,
  rooms,
  occupiedRoomIds,
  roomSessionCountById,
  restrictedRoomIds,
  restrictionLabel = 'Khusus Pembelajaran',
  selectedRoomId,
  selectedRoomIds,
  hoveredRoomId,
  onHoverRoom,
  onSelectRoom,
  onDeselectRoom,
  onOpenBooking,
  headerControls,
  headerSubtitle,
  hideSelectedBar = false,
  highlightedRoomIds,
  enableMarqueeSelect = false,
  onMarqueeSelectRooms,
  multiSelectMode = false,
}: FloorPlanViewerProps) {
  const roomByCode = useMemo(() => {
    const map = new Map<string, BookableRoom>();
    for (const r of rooms) {
      map.set(r.code, r);
      if (r.shortCode && !map.has(r.shortCode)) {
        map.set(r.shortCode, r);
      }
    }
    return map;
  }, [rooms]);
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? null;
  const isRoomSelected = (roomId: string) =>
    Boolean(selectedRoomIds?.has(roomId) || selectedRoomId === roomId);

  const isCourtyard = layout.kind === 'courtyard';
  const hasUtilityOrNonBookable =
    layout.kind === 'single-wing'
      ? Boolean(layout.utilityRoom)
      : layout.kind === 'gedung-a'
        ? layout.slots.some((slot) => slot.kind === 'non-bookable')
        : [
            ...layout.topLeftSlots,
            layout.topRightSlot,
            ...layout.bottomSlots,
          ].some((slot) => slot.kind === 'non-bookable');

  const svgHeight =
    layout.kind === 'gedung-a'
      ? layout.svgHeight
      : isCourtyard
        ? 546
        : layout.utilityRoom
          ? 406
          : 244;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const suppressNextClickRef = useRef(false);
  const marqueeDragRef = useRef<MarqueeDragState | null>(null);
  const [marqueeDrag, setMarqueeDrag] = useState<MarqueeDragState | null>(null);

  const floorRoomRects = useMemo(
    () => computeFloorRoomRects(layout, roomByCode, restrictedRoomIds),
    [layout, roomByCode, restrictedRoomIds],
  );

  const marqueeRect = useMemo<MarqueeBox | null>(() => {
    if (!marqueeDrag?.active) return null;
    const x = Math.min(marqueeDrag.startSvgX, marqueeDrag.currentSvgX);
    const y = Math.min(marqueeDrag.startSvgY, marqueeDrag.currentSvgY);
    const width = Math.abs(marqueeDrag.currentSvgX - marqueeDrag.startSvgX);
    const height = Math.abs(marqueeDrag.currentSvgY - marqueeDrag.startSvgY);
    return { x, y, width, height };
  }, [marqueeDrag]);

  const marqueePreviewIds = useMemo(() => {
    if (!marqueeRect) return new Set<string>();
    return new Set(
      floorRoomRects
        .filter((entry) => rectsIntersect(marqueeRect, entry))
        .map((entry) => entry.room.id),
    );
  }, [floorRoomRects, marqueeRect]);

  const clientToSvgPoint = useCallback(
    (clientX: number, clientY: number) => {
      const svgEl = svgRef.current;
      if (!svgEl) return null;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const x = Math.max(
        0,
        Math.min(960, ((clientX - rect.left) / rect.width) * 960),
      );
      const y = Math.max(
        0,
        Math.min(svgHeight, ((clientY - rect.top) / rect.height) * svgHeight),
      );
      return { x, y };
    },
    [svgHeight],
  );

  const handleRoomClick = useCallback(
    (room: BookableRoom) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      onSelectRoom(room);
    },
    [onSelectRoom],
  );

  const handleSvgPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!enableMarqueeSelect) return;
    if (event.button !== 0 || event.pointerType === 'touch') return;
    const pt = clientToSvgPoint(event.clientX, event.clientY);
    if (!pt) return;
    suppressNextClickRef.current = false;
    const initialState: MarqueeDragState = {
      startClientX: event.clientX,
      startClientY: event.clientY,
      startSvgX: pt.x,
      startSvgY: pt.y,
      currentSvgX: pt.x,
      currentSvgY: pt.y,
      active: false,
    };
    marqueeDragRef.current = initialState;
    setMarqueeDrag(initialState);
  };

  const isMarqueeArmed = marqueeDrag !== null;

  useEffect(() => {
    if (!isMarqueeArmed) return;

    function handleWindowPointerMove(event: PointerEvent) {
      const pt = clientToSvgPoint(event.clientX, event.clientY);
      const prev = marqueeDragRef.current;
      if (!pt || !prev) return;
      const dist = Math.hypot(
        event.clientX - prev.startClientX,
        event.clientY - prev.startClientY,
      );
      const nextState: MarqueeDragState = {
        ...prev,
        currentSvgX: pt.x,
        currentSvgY: pt.y,
        active: prev.active || dist >= MARQUEE_ACTIVATION_PX,
      };
      marqueeDragRef.current = nextState;
      setMarqueeDrag(nextState);
    }

    function handleWindowPointerEnd(event: PointerEvent) {
      const prev = marqueeDragRef.current;
      marqueeDragRef.current = null;
      setMarqueeDrag(null);
      if (!prev) return;

      const endPt = clientToSvgPoint(event.clientX, event.clientY);
      const finalX = endPt?.x ?? prev.currentSvgX;
      const finalY = endPt?.y ?? prev.currentSvgY;
      const dist = Math.hypot(
        event.clientX - prev.startClientX,
        event.clientY - prev.startClientY,
      );
      const wasActive = prev.active || dist >= MARQUEE_ACTIVATION_PX;
      if (wasActive && event.type === 'pointerup') {
        const box: MarqueeBox = {
          x: Math.min(prev.startSvgX, finalX),
          y: Math.min(prev.startSvgY, finalY),
          width: Math.abs(finalX - prev.startSvgX),
          height: Math.abs(finalY - prev.startSvgY),
        };
        const matchedRooms = floorRoomRects
          .filter((entry) => rectsIntersect(box, entry))
          .map((entry) => entry.room);
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
        if (matchedRooms.length > 0) {
          onMarqueeSelectRooms?.(matchedRooms);
        }
      }
    }

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
    };
  }, [isMarqueeArmed, clientToSvgPoint, floorRoomRects, onMarqueeSelectRooms]);

  function renderCourtyardSlot(
    slot: CourtyardSlot,
    key: string,
    x: number,
    y: number,
    width: number,
    height: number,
    doorEdge: DoorEdge,
  ) {
    if (slot.kind === 'room') {
      const room = roomByCode.get(slot.roomCode);
      if (!room) return null;
      return (
        <FloorPlanRoomSlot
          key={room.id}
          room={room}
          x={x}
          y={y}
          width={width}
          height={height}
          doorEdge={doorEdge}
          hasFoldingWallLeft={slot.hasFoldingWallLeft}
          hasFoldingWallRight={slot.hasFoldingWallRight}
          subZones={slot.subZones}
          isSelected={isRoomSelected(room.id)}
          isMarqueePreview={marqueePreviewIds.has(room.id)}
          isHovered={hoveredRoomId === room.id}
          isOccupied={
            room.jadwalRoomId !== undefined &&
            occupiedRoomIds.has(room.jadwalRoomId)
          }
          sessionCount={roomSessionCountById?.get(room.id) ?? 0}
          isRestricted={Boolean(restrictedRoomIds?.has(room.id))}
          restrictionLabel={restrictionLabel}
          isDimmed={Boolean(
            highlightedRoomIds && !highlightedRoomIds.has(room.id),
          )}
          isSearchMatch={Boolean(
            highlightedRoomIds && highlightedRoomIds.has(room.id),
          )}
          onHoverRoom={onHoverRoom}
          onSelectRoom={handleRoomClick}
          onDeselectRoom={onDeselectRoom}
          onOpenBooking={onOpenBooking}
        />
      );
    }

    if (slot.kind === 'non-bookable') {
      return (
        <CourtyardNonBookableSlot
          key={key}
          id={slot.id}
          x={x}
          y={y}
          width={width}
          height={height}
          roomNumber={slot.roomNumber}
          label={slot.label}
          code={slot.code}
          note={slot.note}
          doorEdge={doorEdge}
        />
      );
    }

    if (slot.kind === 'entrance') {
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      return (
        <g key={key} aria-hidden="true">
          <rect
            x={x}
            y={y}
            width={width}
            height={height}
            rx="8"
            className="rmb-floorplan-entrance__box"
          />
          {slot.roomNumber !== undefined && (
            <>
              <circle
                cx={centerX}
                cy={y + 34}
                r="13"
                className="rmb-floorplan-entrance__num-bg"
              />
              <text
                x={centerX}
                y={y + 38}
                textAnchor="middle"
                className="rmb-floorplan-entrance__num-text"
              >
                {slot.roomNumber}
              </text>
            </>
          )}
          <rect
            x={x + 14}
            y={centerY - 6}
            width={width - 28}
            height="28"
            rx="6"
            className="rmb-floorplan-entrance__pill"
          />
          <text
            x={centerX}
            y={centerY + 12}
            textAnchor="middle"
            className="rmb-floorplan-entrance__label"
          >
            {slot.label.toUpperCase()}
          </text>
          <path
            d={`M ${centerX} ${y + height - 18} L ${centerX} ${y + height - 42} M ${centerX - 7} ${y + height - 35} L ${centerX} ${y + height - 42} L ${centerX + 7} ${y + height - 35}`}
            fill="none"
            className="rmb-floorplan-entrance__arrow"
          />
        </g>
      );
    }

    return (
      <g key={key} aria-hidden="true">
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx="8"
          className="rmb-floorplan-corridor__box"
        />
        {slot.label && (
          <text
            x={x + width / 2}
            y={y + height / 2 + 4}
            textAnchor="middle"
            className="rmb-floorplan-corridor__label"
          >
            {slot.label}
          </text>
        )}
      </g>
    );
  }

  return (
    <section
      className="rmb-floorplan-card"
      aria-label={`Denah interaktif ${building.name} Lantai ${floorNumber}`}
    >
      <div className="rmb-floorplan-card__top">
        <div>
          <span className="rmb-floorplan-card__eyebrow">
            DENAH LANTAI INTERAKTIF
          </span>
          <h4 className="rmb-floorplan-card__title">
            Denah {building.name} — Lantai {floorNumber}
          </h4>
          {headerSubtitle && (
            <p className="rmb-floorplan-card__subtitle">{headerSubtitle}</p>
          )}
        </div>
        {headerControls ?? (
          <span className="rmb-floorplan-card__hint">
            {rooms.length > 0
              ? 'Klik ruangan pada denah untuk menyorot, klik ganda untuk langsung mengajukan'
              : 'Denah orientasi lantai (seluruh ruangan non-peminjaman)'}
          </span>
        )}
      </div>

      <div className="rmb-floorplan-viewport">
        <svg
          ref={svgRef}
          viewBox={`0 0 960 ${svgHeight}`}
          className={clsx(
            'rmb-floorplan-svg',
            enableMarqueeSelect && 'rmb-floorplan-svg--marquee-enabled',
            marqueeDrag?.active && 'rmb-floorplan-svg--dragging',
          )}
          role="group"
          aria-label={`Tata letak ruangan ${building.name} Lantai ${floorNumber}`}
          onPointerDown={handleSvgPointerDown}
        >
          <defs>
            <pattern
              id={`floorplan-grid-${building.id}-${floorNumber}`}
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="2"
                cy="2"
                r="1"
                fill="var(--map-grid)"
                opacity="0.9"
              />
            </pattern>
          </defs>

          {/* Kanvas denah */}
          <rect
            x="0"
            y="0"
            width="960"
            height={svgHeight}
            rx="14"
            fill="var(--map-bg)"
          />
          <rect
            x="14"
            y="14"
            width="932"
            height={svgHeight - 28}
            rx="10"
            fill={`url(#floorplan-grid-${building.id}-${floorNumber})`}
            stroke="var(--color-border)"
            strokeWidth="1.5"
          />

          {layout.kind === 'gedung-a' && (
            <>
              {layout.slots.map((slot) => {
                // Jika seluruh lantai berstatus Not Available (Gedung A Lt. 1),
                // tampilkan seluruh blok abu-abu polos seragam tanpa tulisan di tiap kotak
                if (layout.isFloorUnavailable) {
                  if (slot.kind === 'stairs') {
                    const steps = 6;
                    const stepGap = Math.max(10, (slot.height - 24) / steps);
                    return (
                      <g key={slot.id} aria-hidden="true">
                        <rect
                          x={slot.x}
                          y={slot.y}
                          width={slot.width}
                          height={slot.height}
                          rx="4"
                          className="rmb-floorplan-unavailable-block"
                        />
                        {Array.from({ length: steps }).map((_, stepIdx) => (
                          <line
                            key={`${slot.id}-step-${stepIdx}`}
                            x1={slot.x + 6}
                            y1={slot.y + 12 + stepIdx * stepGap}
                            x2={slot.x + slot.width - 6}
                            y2={slot.y + 12 + stepIdx * stepGap}
                            className="rmb-floorplan-unavailable-stair"
                          />
                        ))}
                      </g>
                    );
                  }

                  return (
                    <rect
                      key={
                        slot.kind === 'room' ? `u-${slot.roomCode}` : slot.id
                      }
                      x={slot.x}
                      y={slot.y}
                      width={slot.width}
                      height={slot.height}
                      rx="4"
                      className={
                        slot.kind === 'corridor'
                          ? 'rmb-floorplan-unavailable-corridor'
                          : 'rmb-floorplan-unavailable-block'
                      }
                      aria-hidden="true"
                    />
                  );
                }

                if (slot.kind === 'corridor') {
                  return (
                    <g key={slot.id} aria-hidden="true">
                      <rect
                        x={slot.x}
                        y={slot.y}
                        width={slot.width}
                        height={slot.height}
                        rx="8"
                        className="rmb-floorplan-corridor__box"
                      />
                      {slot.label && (
                        <text
                          x={slot.x + slot.width / 2}
                          y={slot.y + slot.height / 2 + 4}
                          textAnchor="middle"
                          className="rmb-floorplan-corridor__label"
                        >
                          {slot.label}
                        </text>
                      )}
                    </g>
                  );
                }

                if (slot.kind === 'stairs') {
                  const steps = 6;
                  const stepGap = Math.max(10, (slot.height - 46) / steps);
                  return (
                    <g key={slot.id} aria-hidden="true">
                      <rect
                        x={slot.x}
                        y={slot.y}
                        width={slot.width}
                        height={slot.height}
                        rx="6"
                        className="rmb-floorplan-core__box"
                      />
                      {Array.from({ length: steps }).map((_, stepIdx) => (
                        <line
                          key={`${slot.id}-step-${stepIdx}`}
                          x1={slot.x + 6}
                          y1={slot.y + 12 + stepIdx * stepGap}
                          x2={slot.x + slot.width - 6}
                          y2={slot.y + 12 + stepIdx * stepGap}
                          className="rmb-floorplan-core__stair"
                        />
                      ))}
                      <text
                        x={slot.x + slot.width / 2}
                        y={slot.y + slot.height - 12}
                        textAnchor="middle"
                        style={{
                          fontSize: slot.width < 56 ? '7.5px' : '9px',
                        }}
                        className="rmb-floorplan-core__label"
                      >
                        TANGGA
                      </text>
                    </g>
                  );
                }

                if (slot.kind === 'toilet') {
                  return (
                    <g key={slot.id} aria-hidden="true">
                      <rect
                        x={slot.x}
                        y={slot.y}
                        width={slot.width}
                        height={slot.height}
                        rx="8"
                        className="rmb-floorplan-core__box"
                      />
                      <rect
                        x={slot.x + 12}
                        y={slot.y + 12}
                        width={slot.width - 24}
                        height="22"
                        rx="5"
                        className="rmb-floorplan-core__badge"
                      />
                      <text
                        x={slot.x + slot.width / 2}
                        y={slot.y + 27}
                        textAnchor="middle"
                        className="rmb-floorplan-core__label"
                      >
                        {slot.label ?? 'TOILET'}
                      </text>
                      {[0, 1].map((stallIdx) => (
                        <rect
                          key={`${slot.id}-stall-${stallIdx}`}
                          x={slot.x + 12 + stallIdx * ((slot.width - 28) / 2 + 4)}
                          y={slot.y + 44}
                          width={(slot.width - 28) / 2}
                          height={slot.height - 58}
                          rx="4"
                          className="rmb-floorplan-core__stall"
                        />
                      ))}
                    </g>
                  );
                }

                if (slot.kind === 'non-bookable') {
                  return (
                    <CourtyardNonBookableSlot
                      key={slot.id}
                      id={slot.id}
                      x={slot.x}
                      y={slot.y}
                      width={slot.width}
                      height={slot.height}
                      label={slot.label}
                      code={slot.code}
                      note={slot.note}
                      doorEdge={slot.doorEdge}
                    />
                  );
                }

                const room =
                  roomByCode.get(slot.roomCode) ??
                  (slot.fallbackCode
                    ? roomByCode.get(slot.fallbackCode)
                    : undefined);
                if (!room) {
                  return (
                    <CourtyardNonBookableSlot
                      key={`missing-${slot.roomCode}`}
                      id={`missing-${slot.roomCode}`}
                      x={slot.x}
                      y={slot.y}
                      width={slot.width}
                      height={slot.height}
                      label={slot.roomCode}
                      note="Belum Tersedia"
                      doorEdge={slot.doorEdge}
                    />
                  );
                }

                return (
                  <FloorPlanRoomSlot
                    key={room.id}
                    room={room}
                    x={slot.x}
                    y={slot.y}
                    width={slot.width}
                    height={slot.height}
                    doorEdge={slot.doorEdge}
                    isSelected={isRoomSelected(room.id)}
                    isMarqueePreview={marqueePreviewIds.has(room.id)}
                    isHovered={hoveredRoomId === room.id}
                    isOccupied={
                      room.jadwalRoomId !== undefined &&
                      occupiedRoomIds.has(room.jadwalRoomId)
                    }
                    sessionCount={roomSessionCountById?.get(room.id) ?? 0}
                    isRestricted={Boolean(restrictedRoomIds?.has(room.id))}
                    restrictionLabel={restrictionLabel}
                    isDimmed={Boolean(
                      highlightedRoomIds && !highlightedRoomIds.has(room.id),
                    )}
                    isSearchMatch={Boolean(
                      highlightedRoomIds && highlightedRoomIds.has(room.id),
                    )}
                    onHoverRoom={onHoverRoom}
                    onSelectRoom={handleRoomClick}
                    onDeselectRoom={onDeselectRoom}
                    onOpenBooking={onOpenBooking}
                  />
                );
              })}

              {layout.unavailableBanner && (
                <g
                  data-testid="floorplan-unavailable-banner"
                  aria-label={`${layout.unavailableBanner.title} — ${layout.unavailableBanner.subtitle}`}
                >
                  <rect
                    x={layout.unavailableBanner.x}
                    y={layout.unavailableBanner.y}
                    width={layout.unavailableBanner.width}
                    height={layout.unavailableBanner.height}
                    rx="10"
                    className="rmb-floorplan-unavailable__box"
                  />
                  <text
                    x={
                      layout.unavailableBanner.x +
                      layout.unavailableBanner.width / 2
                    }
                    y={layout.unavailableBanner.y + 24}
                    textAnchor="middle"
                    className="rmb-floorplan-unavailable__title"
                  >
                    {layout.unavailableBanner.title}
                  </text>
                  <text
                    x={
                      layout.unavailableBanner.x +
                      layout.unavailableBanner.width / 2
                    }
                    y={layout.unavailableBanner.y + 44}
                    textAnchor="middle"
                    className="rmb-floorplan-unavailable__sub"
                  >
                    {layout.unavailableBanner.subtitle}
                  </text>
                </g>
              )}
            </>
          )}

          {layout.kind === 'single-wing' && (
            <>
              {/* Sayap Kiri */}
              {layout.leftWingRoomCodes.map((code, index) => {
                const room = roomByCode.get(code);
                if (!room) return null;
                const leftPositions = [32, 224];
                return (
                  <FloorPlanRoomSlot
                    key={room.id}
                    room={room}
                    x={leftPositions[index] ?? 32}
                    y={34}
                    width={188}
                    height={176}
                    isSelected={isRoomSelected(room.id)}
                    isMarqueePreview={marqueePreviewIds.has(room.id)}
                    isHovered={hoveredRoomId === room.id}
                    isOccupied={
                      room.jadwalRoomId !== undefined &&
                      occupiedRoomIds.has(room.jadwalRoomId)
                    }
                    sessionCount={roomSessionCountById?.get(room.id) ?? 0}
                    isRestricted={Boolean(restrictedRoomIds?.has(room.id))}
                    restrictionLabel={restrictionLabel}
                    isDimmed={Boolean(
                      highlightedRoomIds && !highlightedRoomIds.has(room.id),
                    )}
                    isSearchMatch={Boolean(
                      highlightedRoomIds && highlightedRoomIds.has(room.id),
                    )}
                    onHoverRoom={onHoverRoom}
                    onSelectRoom={handleRoomClick}
                    onDeselectRoom={onDeselectRoom}
                    onOpenBooking={onOpenBooking}
                  />
                );
              })}

              {/* Zona Tengah: Toilet & Tangga */}
              <g aria-hidden="true">
                <rect
                  x="418"
                  y="34"
                  width="124"
                  height="176"
                  rx="8"
                  className="rmb-floorplan-core__box"
                />

                {layout.hasToilet && (
                  <g>
                    <rect
                      x="434"
                      y="48"
                      width="92"
                      height="26"
                      rx="6"
                      className="rmb-floorplan-core__badge"
                    />
                    <text
                      x="480"
                      y="65"
                      textAnchor="middle"
                      className="rmb-floorplan-core__label"
                    >
                      TOILET
                    </text>
                  </g>
                )}

                {layout.hasStairs && (
                  <g>
                    {[0, 1, 2, 3, 4, 5].map((stepIdx) => {
                      const baseY = layout.hasToilet ? 90 : 66;
                      return (
                        <line
                          key={stepIdx}
                          x1="436"
                          y1={baseY + stepIdx * 12}
                          x2="524"
                          y2={baseY + stepIdx * 12}
                          className="rmb-floorplan-core__stair"
                        />
                      );
                    })}
                    <rect
                      x="434"
                      y={layout.hasToilet ? 166 : 148}
                      width="92"
                      height="26"
                      rx="6"
                      className="rmb-floorplan-core__badge"
                    />
                    <text
                      x="480"
                      y={layout.hasToilet ? 183 : 165}
                      textAnchor="middle"
                      className="rmb-floorplan-core__label"
                    >
                      TANGGA
                    </text>
                  </g>
                )}
              </g>

              {/* Sayap Kanan */}
              {layout.rightWingRoomCodes.map((code, index) => {
                const room = roomByCode.get(code);
                if (!room) return null;
                const rightPositions = [548, 740];
                return (
                  <FloorPlanRoomSlot
                    key={room.id}
                    room={room}
                    x={rightPositions[index] ?? 548}
                    y={34}
                    width={188}
                    height={176}
                    isSelected={isRoomSelected(room.id)}
                    isMarqueePreview={marqueePreviewIds.has(room.id)}
                    isHovered={hoveredRoomId === room.id}
                    isOccupied={
                      room.jadwalRoomId !== undefined &&
                      occupiedRoomIds.has(room.jadwalRoomId)
                    }
                    sessionCount={roomSessionCountById?.get(room.id) ?? 0}
                    isRestricted={Boolean(restrictedRoomIds?.has(room.id))}
                    restrictionLabel={restrictionLabel}
                    isDimmed={Boolean(
                      highlightedRoomIds && !highlightedRoomIds.has(room.id),
                    )}
                    isSearchMatch={Boolean(
                      highlightedRoomIds && highlightedRoomIds.has(room.id),
                    )}
                    onHoverRoom={onHoverRoom}
                    onSelectRoom={handleRoomClick}
                    onDeselectRoom={onDeselectRoom}
                    onOpenBooking={onOpenBooking}
                  />
                );
              })}

              {/* Ruangan Utilitas Non-Peminjaman (contoh: Ruang Gudang Lantai 2) */}
              {layout.utilityRoom && (
                <CourtyardNonBookableSlot
                  id={layout.utilityRoom.id}
                  x={32}
                  y={224}
                  width={188}
                  height={148}
                  roomNumber={layout.utilityRoom.roomNumber}
                  label={layout.utilityRoom.label}
                  code={layout.utilityRoom.code}
                  note={layout.utilityRoom.note}
                />
              )}
            </>
          )}

          {layout.kind === 'courtyard' && (
            <>
              {/* Baris Atas: 2 Slot Kiri */}
              {layout.topLeftSlots.map((slot, idx) =>
                renderCourtyardSlot(
                  slot,
                  `top-left-${idx}`,
                  idx === 0 ? 28 : 216,
                  28,
                  182,
                  160,
                  idx === 0 ? 'bottom-right' : 'bottom-left',
                ),
              )}

              {/* Zona Tengah-Atas: Tangga + Lift */}
              <g aria-hidden="true">
                <rect
                  x="404"
                  y="28"
                  width="148"
                  height="160"
                  rx="8"
                  className="rmb-floorplan-core__box"
                />
                {[0, 1, 2, 3, 4, 5].map((stepIdx) => (
                  <line
                    key={`top-stair-${stepIdx}`}
                    x1="420"
                    y1={40 + stepIdx * 10}
                    x2="536"
                    y2={40 + stepIdx * 10}
                    className="rmb-floorplan-core__stair"
                  />
                ))}
                <rect
                  x="432"
                  y="98"
                  width="92"
                  height="22"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="478"
                  y="113"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  TANGGA
                </text>
                <rect
                  x="442"
                  y="126"
                  width="72"
                  height="48"
                  rx="6"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="478"
                  y="154"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  LIFT
                </text>
              </g>

              {/* Zona Tengah-Atas: Toilet */}
              <g aria-hidden="true">
                <rect
                  x="558"
                  y="28"
                  width="94"
                  height="160"
                  rx="8"
                  className="rmb-floorplan-core__box"
                />
                <rect
                  x="568"
                  y="38"
                  width="74"
                  height="22"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="605"
                  y="53"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  TOILET
                </text>
                {[0, 1, 2, 3].map((stallIdx) => (
                  <rect
                    key={`toilet-stall-${stallIdx}`}
                    x="598"
                    y={70 + stallIdx * 24}
                    width="42"
                    height="18"
                    rx="3"
                    className="rmb-floorplan-core__stall"
                  />
                ))}
              </g>

              {/* Baris Atas: 1 Slot Lebar Kanan */}
              {renderCourtyardSlot(
                layout.topRightSlot,
                'top-right',
                658,
                28,
                274,
                160,
                'bottom-right',
              )}

              {/* Zona Tengah / Selasar + Lift & Tangga Kiri-Kanan */}
              <g aria-hidden="true">
                {/* Lift & Tangga Sayap Kiri */}
                <rect
                  x="62"
                  y="208"
                  width="132"
                  height="108"
                  rx="8"
                  className="rmb-floorplan-core__box"
                />
                <rect
                  x="84"
                  y="218"
                  width="88"
                  height="32"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="128"
                  y="238"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  LIFT
                </text>
                {[0, 1, 2, 3].map((idx) => (
                  <line
                    key={`left-stair-${idx}`}
                    x1="84"
                    y1={258 + idx * 7}
                    x2="172"
                    y2={258 + idx * 7}
                    className="rmb-floorplan-core__stair"
                  />
                ))}
                <rect
                  x="84"
                  y="286"
                  width="88"
                  height="22"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="128"
                  y="301"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  TANGGA
                </text>

                {/* Atrium Tengah / Lobby Gedung B (interaktif bila centerRoomCode tersedia) */}
                {(() => {
                  const centerRoom = layout.centerRoomCode
                    ? roomByCode.get(layout.centerRoomCode)
                    : undefined;
                  if (!centerRoom) {
                    return (
                      <>
                        <rect
                          x="248"
                          y="208"
                          width="464"
                          height="108"
                          rx="10"
                          className="rmb-floorplan-atrium__box"
                        />
                        <text
                          x="480"
                          y={layout.centerSublabel ? 254 : 267}
                          textAnchor="middle"
                          className="rmb-floorplan-atrium__label"
                        >
                          {layout.centerLabel}
                        </text>
                        {layout.centerSublabel && (
                          <text
                            x="480"
                            y="276"
                            textAnchor="middle"
                            className="rmb-floorplan-atrium__sub"
                          >
                            {layout.centerSublabel}
                          </text>
                        )}
                      </>
                    );
                  }

                  const isCenterRestricted = Boolean(
                    restrictedRoomIds?.has(centerRoom.id),
                  );
                  const isCenterSelected =
                    !isCenterRestricted && isRoomSelected(centerRoom.id);
                  const isCenterMarqueePreview =
                    !isCenterRestricted && marqueePreviewIds.has(centerRoom.id);
                  const isCenterHovered =
                    !isCenterRestricted && hoveredRoomId === centerRoom.id;
                  const centerSessionCount =
                    roomSessionCountById?.get(centerRoom.id) ?? 0;
                  const isCenterOccupied =
                    !isCenterRestricted &&
                    ((centerRoom.jadwalRoomId !== undefined &&
                      occupiedRoomIds.has(centerRoom.jadwalRoomId)) ||
                      centerSessionCount > 0);
                  const isCenterDimmed = Boolean(
                    highlightedRoomIds &&
                    !highlightedRoomIds.has(centerRoom.id),
                  );
                  const isCenterMatch = Boolean(
                    highlightedRoomIds && highlightedRoomIds.has(centerRoom.id),
                  );

                  return (
                    <g
                      role="button"
                      tabIndex={isCenterRestricted ? -1 : 0}
                      data-testid={`floorplan-room-${centerRoom.code}`}
                      aria-label={
                        isCenterRestricted
                          ? `${centerRoom.name} (${centerRoom.code}) — ${restrictionLabel}`
                          : `Pilih ${centerRoom.name} (${centerRoom.code})`
                      }
                      aria-disabled={isCenterRestricted || undefined}
                      aria-pressed={isCenterSelected}
                      className={clsx(
                        'rmb-floorplan-room',
                        isCenterSelected && 'rmb-floorplan-room--selected',
                        isCenterMarqueePreview &&
                          !isCenterSelected &&
                          'rmb-floorplan-room--marquee-preview',
                        isCenterHovered &&
                          !isCenterSelected &&
                          'rmb-floorplan-room--hovered',
                        isCenterOccupied && 'rmb-floorplan-room--occupied',
                        isCenterRestricted && 'rmb-floorplan-room--restricted',
                        isCenterDimmed && 'rmb-floorplan-room--dimmed',
                        isCenterMatch && 'rmb-floorplan-room--search-match',
                      )}
                      onClick={() => {
                        if (!isCenterRestricted) handleRoomClick(centerRoom);
                      }}
                      onDoubleClick={() => {
                        if (!isCenterRestricted) onOpenBooking(centerRoom);
                      }}
                      onMouseEnter={() => {
                        if (!isCenterRestricted) onHoverRoom(centerRoom.id);
                      }}
                      onMouseLeave={() => onHoverRoom(null)}
                      onFocus={() => {
                        if (!isCenterRestricted) onHoverRoom(centerRoom.id);
                      }}
                      onBlur={() => onHoverRoom(null)}
                      onKeyDown={(e) => {
                        if (isCenterRestricted) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectRoom(centerRoom);
                        }
                      }}
                    >
                      {isCenterSelected && (
                        <rect
                          x="244"
                          y="204"
                          width="472"
                          height="116"
                          rx="12"
                          fill="none"
                          stroke="var(--color-accent)"
                          strokeWidth="3"
                        />
                      )}
                      <rect
                        x="248"
                        y="208"
                        width="464"
                        height="108"
                        rx="10"
                        className="rmb-floorplan-room__box"
                      />
                      {isCenterRestricted && (
                        <g>
                          <rect
                            x="408"
                            y="214"
                            width="144"
                            height="18"
                            rx="9"
                            className="rmb-floorplan-room__tag-bg rmb-floorplan-room__tag-bg--restricted"
                          />
                          <text
                            x="480"
                            y="226"
                            textAnchor="middle"
                            className="rmb-floorplan-room__tag-text rmb-floorplan-room__tag-text--restricted"
                          >
                            {restrictionLabel}
                          </text>
                        </g>
                      )}
                      {isCenterSelected && onDeselectRoom ? (
                        <g
                          role="button"
                          tabIndex={0}
                          data-testid={`floorplan-room-deselect-${centerRoom.code}`}
                          aria-label={`Batal pilih ${centerRoom.name} (${centerRoom.code})`}
                          className="rmb-floorplan-room__deselect"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeselectRoom(centerRoom);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              onDeselectRoom(centerRoom);
                            }
                          }}
                        >
                          <circle
                            cx="694"
                            cy="226"
                            r="10"
                            className="rmb-floorplan-room__deselect-bg"
                          />
                          <path
                            d="M 690.5 222.5 L 697.5 229.5 M 697.5 222.5 L 690.5 229.5"
                            fill="none"
                            className="rmb-floorplan-room__deselect-icon"
                          />
                        </g>
                      ) : (
                        <circle
                          cx="694"
                          cy="226"
                          r="5"
                          className={clsx(
                            'rmb-floorplan-room__status',
                            isCenterOccupied &&
                              'rmb-floorplan-room__status--occupied',
                            isCenterRestricted &&
                              'rmb-floorplan-room__status--restricted',
                          )}
                        />
                      )}
                      <text
                        x="480"
                        y={isCenterRestricted ? 252 : 246}
                        textAnchor="middle"
                        className="rmb-floorplan-room__title"
                      >
                        {centerRoom.name}
                      </text>
                      <text
                        x="480"
                        y={isCenterRestricted ? 269 : 265}
                        textAnchor="middle"
                        className="rmb-floorplan-atrium__sub"
                      >
                        Kapasitas {centerRoom.capacity} orang •{' '}
                        {isCenterRestricted
                          ? restrictionLabel
                          : (layout.centerSublabel ?? 'Dapat Dipinjam')}
                      </text>
                      <rect
                        x="414"
                        y="278"
                        width="132"
                        height="24"
                        rx="6"
                        className="rmb-floorplan-room__code-bg"
                      />
                      <text
                        x="480"
                        y="294"
                        textAnchor="middle"
                        className="rmb-floorplan-room__code-text"
                      >
                        {centerRoom.code}
                      </text>
                    </g>
                  );
                })()}

                {/* Lift & Tangga Sayap Kanan */}
                <rect
                  x="766"
                  y="208"
                  width="132"
                  height="108"
                  rx="8"
                  className="rmb-floorplan-core__box"
                />
                <rect
                  x="788"
                  y="218"
                  width="88"
                  height="32"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="832"
                  y="238"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  LIFT
                </text>
                {[0, 1, 2, 3].map((idx) => (
                  <line
                    key={`right-stair-${idx}`}
                    x1="788"
                    y1={258 + idx * 7}
                    x2="876"
                    y2={258 + idx * 7}
                    className="rmb-floorplan-core__stair"
                  />
                ))}
                <rect
                  x="788"
                  y="286"
                  width="88"
                  height="22"
                  rx="5"
                  className="rmb-floorplan-core__badge"
                />
                <text
                  x="832"
                  y="301"
                  textAnchor="middle"
                  className="rmb-floorplan-core__label"
                >
                  TANGGA
                </text>
              </g>

              {/* Baris Bawah: Slot Dinamis Sesuai Proporsi */}
              {(() => {
                const gap = 6;
                const totalFlex = layout.bottomSlots.reduce(
                  (sum, slot) => sum + slot.flex,
                  0,
                );
                const usableWidth = 904 - gap * (layout.bottomSlots.length - 1);
                let cursorX = 28;

                return layout.bottomSlots.map((slot, idx) => {
                  const slotWidth = (slot.flex / totalFlex) * usableWidth;
                  const slotX = cursorX;
                  cursorX += slotWidth + gap;

                  return renderCourtyardSlot(
                    slot,
                    `bottom-${idx}`,
                    slotX,
                    336,
                    slotWidth,
                    180,
                    'top-right',
                  );
                });
              })()}
            </>
          )}
          {marqueeRect && (
            <rect
              data-testid="floorplan-marquee-rect"
              className="rmb-floorplan-marquee"
              x={marqueeRect.x}
              y={marqueeRect.y}
              width={marqueeRect.width}
              height={marqueeRect.height}
              rx="8"
            />
          )}
        </svg>
      </div>

      {/* Legenda & Quick Booking Bar */}
      <div className="rmb-floorplan-footer">
        <div className="rmb-floorplan-legend">
          {rooms.length > 0 && (
            <>
              <span className="rmb-map-legend__item">
                <span
                  className="rmb-floorplan-dot rmb-floorplan-dot--clear"
                  aria-hidden="true"
                />
                <span>Bebas Jadwal Kuliah</span>
              </span>
              <span className="rmb-map-legend__item">
                <span
                  className="rmb-floorplan-dot rmb-floorplan-dot--occupied"
                  aria-hidden="true"
                />
                <span>Ada Jadwal Kuliah</span>
              </span>
              {(!hideSelectedBar ||
                multiSelectMode ||
                (selectedRoomIds && selectedRoomIds.size > 0)) && (
                <span className="rmb-map-legend__item">
                  <span
                    className="rmb-map-legend__swatch rmb-map-legend__swatch--selected"
                    aria-hidden="true"
                  />
                  <span>Ruang Terpilih</span>
                </span>
              )}
            </>
          )}
          {hasUtilityOrNonBookable && (
            <span className="rmb-map-legend__item">
              <span
                className="rmb-map-legend__swatch rmb-map-legend__swatch--inactive"
                aria-hidden="true"
              />
              <span>Utilitas / Non-Peminjaman</span>
            </span>
          )}
        </div>

        {!hideSelectedBar && selectedRoom && (
          <div className="rmb-floorplan-selected-bar">
            <span className="rmb-floorplan-selected-bar__text">
              Terpilih: <strong>{selectedRoom.name}</strong> (
              <code>{selectedRoom.code}</code>)
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onOpenBooking(selectedRoom)}
            >
              Ajukan Peminjaman
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
