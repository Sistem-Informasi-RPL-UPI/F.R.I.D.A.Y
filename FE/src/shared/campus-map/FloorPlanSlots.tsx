import clsx from 'clsx';
import { type KeyboardEvent } from 'react';
import type { BookableRoom } from './campusBuildings';

export type DoorEdge =
  'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

function wrapRoomLabel(text: string, maxChars = 17): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, 3);
}

function getDoorPath(
  x: number,
  y: number,
  width: number,
  height: number,
  doorEdge: DoorEdge,
  doorSize = 22,
): string {
  switch (doorEdge) {
    case 'bottom-left':
      return `M ${x + doorSize} ${y + height} L ${x + doorSize} ${y + height - doorSize} A ${doorSize} ${doorSize} 0 0 0 ${x} ${y + height}`;
    case 'top-right':
      return `M ${x + width - doorSize} ${y} L ${x + width - doorSize} ${y + doorSize} A ${doorSize} ${doorSize} 0 0 0 ${x + width} ${y}`;
    case 'top-left':
      return `M ${x + doorSize} ${y} L ${x + doorSize} ${y + doorSize} A ${doorSize} ${doorSize} 0 0 1 ${x} ${y}`;
    case 'bottom-right':
    default:
      return `M ${x + width - doorSize} ${y + height} L ${x + width - doorSize} ${y + height - doorSize} A ${doorSize} ${doorSize} 0 0 1 ${x + width} ${y + height}`;
  }
}

function getFoldingWallPoints(
  edgeX: number,
  y: number,
  height: number,
): string {
  const top = y + 18;
  const bottom = y + height - 18;
  const step = 12;
  const points: string[] = [];
  let toggle = false;
  for (let cy = top; cy <= bottom; cy += step) {
    const dx = toggle ? 4 : -4;
    points.push(`${edgeX + dx},${cy}`);
    toggle = !toggle;
  }
  return points.join(' ');
}

interface RoomSlotProps {
  room: BookableRoom;
  x: number;
  y: number;
  width: number;
  height: number;
  doorEdge?: DoorEdge;
  hasFoldingWallLeft?: boolean;
  hasFoldingWallRight?: boolean;
  subZones?: readonly string[];
  isSelected: boolean;
  isMarqueePreview?: boolean;
  isHovered: boolean;
  isOccupied: boolean;
  sessionCount?: number;
  isRestricted?: boolean;
  restrictionLabel?: string;
  isDimmed?: boolean;
  isSearchMatch?: boolean;
  onHoverRoom: (roomId: string | null) => void;
  onSelectRoom: (room: BookableRoom) => void;
  onDeselectRoom?: (room: BookableRoom) => void;
  onOpenBooking: (room: BookableRoom) => void;
}

export function FloorPlanRoomSlot({
  room,
  x,
  y,
  width,
  height,
  doorEdge = 'bottom-right',
  hasFoldingWallLeft = false,
  hasFoldingWallRight = false,
  subZones,
  isSelected,
  isMarqueePreview = false,
  isHovered,
  isOccupied,
  sessionCount = 0,
  isRestricted = false,
  restrictionLabel = 'Khusus Pembelajaran',
  isDimmed = false,
  isSearchMatch = false,
  onHoverRoom,
  onSelectRoom,
  onDeselectRoom,
  onOpenBooking,
}: RoomSlotProps) {
  const maxChars = Math.max(9, Math.floor((width - 20) / 7.4));
  const lines = wrapRoomLabel(room.name, maxChars);
  const centerX = x + width / 2;
  const veryCompact = height <= 125;
  const compact = height <= 165;
  const lineStep = lines.length === 3 ? 13.5 : veryCompact ? 14 : 16.5;
  const baseTitleY = veryCompact ? y + 48 : compact ? y + 66 : y + 74;
  const startY =
    lines.length === 1
      ? baseTitleY + 8
      : lines.length === 2
        ? baseTitleY
        : baseTitleY - 8;
  const hasOccupied = isOccupied || sessionCount > 0;
  const showRestrictionTag = isRestricted;
  const tagText = isRestricted
    ? restrictionLabel
    : room.organizationOnly
      ? 'Khusus UKM / ORMAWA'
      : null;
  const showInfoTag = !showRestrictionTag && Boolean(tagText) && width >= 145;
  const showDeselectBtn = isSelected && !isRestricted && Boolean(onDeselectRoom);
  const codePad = width < 120 ? 6 : 14;

  function handleKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (isRestricted) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectRoom(room);
    }
  }

  return (
    <g
      role="button"
      tabIndex={isRestricted ? -1 : 0}
      data-testid={`floorplan-room-${room.code}`}
      aria-label={
        isRestricted
          ? `${room.name} (${room.code}) — ${restrictionLabel}`
          : `Pilih ${room.name} (${room.code})`
      }
      aria-disabled={isRestricted || undefined}
      aria-pressed={isSelected}
      className={clsx(
        'rmb-floorplan-room',
        isSelected && 'rmb-floorplan-room--selected',
        isMarqueePreview &&
          !isSelected &&
          'rmb-floorplan-room--marquee-preview',
        isHovered &&
          !isSelected &&
          !isRestricted &&
          'rmb-floorplan-room--hovered',
        hasOccupied && !isRestricted && 'rmb-floorplan-room--occupied',
        isRestricted && 'rmb-floorplan-room--restricted',
        isDimmed && 'rmb-floorplan-room--dimmed',
        isSearchMatch && 'rmb-floorplan-room--search-match',
      )}
      onClick={() => {
        if (!isRestricted) onSelectRoom(room);
      }}
      onDoubleClick={() => {
        if (!isRestricted) onOpenBooking(room);
      }}
      onMouseEnter={() => {
        if (!isRestricted) onHoverRoom(room.id);
      }}
      onMouseLeave={() => onHoverRoom(null)}
      onFocus={() => {
        if (!isRestricted) onHoverRoom(room.id);
      }}
      onBlur={() => onHoverRoom(null)}
      onKeyDown={handleKeyDown}
    >
      {isSelected && (
        <rect
          x={x - 4}
          y={y - 4}
          width={width + 8}
          height={height + 8}
          rx="12"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="3"
        />
      )}

      {/* Kotak ruangan */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="8"
        className="rmb-floorplan-room__box"
      />

      {/* Indikator partisi lipat bila tersedia */}
      {hasFoldingWallLeft && (
        <polyline
          points={getFoldingWallPoints(x, y, height)}
          fill="none"
          className="rmb-floorplan-folding-wall"
        />
      )}
      {hasFoldingWallRight && (
        <polyline
          points={getFoldingWallPoints(x + width, y, height)}
          fill="none"
          className="rmb-floorplan-folding-wall"
        />
      )}

      {/* Garis ayunan pintu */}
      <path
        d={getDoorPath(x, y, width, height, doorEdge)}
        fill="none"
        className="rmb-floorplan-room__door"
      />

      {/* Badge nomor urut ruang */}
      {room.roomNumber !== undefined && (
        <>
          <circle
            cx={x + 21}
            cy={y + 21}
            r="11"
            className="rmb-floorplan-room__num-bg"
          />
          <text
            x={x + 21}
            y={y + 25}
            textAnchor="middle"
            className="rmb-floorplan-room__num-text"
          >
            {room.roomNumber}
          </text>
        </>
      )}

      {/* Indikator status ketersediaan jadwal & jumlah sesi */}
      {sessionCount > 0 && !isRestricted ? (
        <g>
          <rect
            x={x + width - (showDeselectBtn ? 82 : 64)}
            y={y + 11}
            width="52"
            height="19"
            rx="9.5"
            className="rmb-floorplan-room__session-bg"
          />
          <text
            x={x + width - (showDeselectBtn ? 56 : 38)}
            y={y + 24}
            textAnchor="middle"
            className="rmb-floorplan-room__session-text"
          >
            {sessionCount} Sesi
          </text>
        </g>
      ) : (
        !showDeselectBtn && (
          <circle
            cx={x + width - 17}
            cy={y + 19}
            r="5"
            className={clsx(
              'rmb-floorplan-room__status',
              hasOccupied && 'rmb-floorplan-room__status--occupied',
              isRestricted && 'rmb-floorplan-room__status--restricted',
            )}
          />
        )
      )}

      {/* Tombol X untuk batal pilih ruangan yang sedang terpilih */}
      {showDeselectBtn && onDeselectRoom && (
        <g
          role="button"
          tabIndex={0}
          data-testid={`floorplan-room-deselect-${room.code}`}
          aria-label={`Batal pilih ${room.name} (${room.code})`}
          className="rmb-floorplan-room__deselect"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onDeselectRoom(room);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onDeselectRoom(room);
            }
          }}
        >
          <circle
            cx={x + width - 16}
            cy={y + 20}
            r="10"
            className="rmb-floorplan-room__deselect-bg"
          />
          <path
            d={`M ${x + width - 19.5} ${y + 16.5} L ${x + width - 12.5} ${y + 23.5} M ${x + width - 12.5} ${y + 16.5} L ${x + width - 19.5} ${y + 23.5}`}
            fill="none"
            className="rmb-floorplan-room__deselect-icon"
          />
        </g>
      )}

      {/* Tag pembatasan / kategori khusus ruangan */}
      {(showRestrictionTag || showInfoTag) && tagText && (
        <g>
          <rect
            x={centerX - Math.min(72, (width - 16) / 2)}
            y={y + 10}
            width={Math.min(144, width - 16)}
            height="18"
            rx="9"
            className={clsx(
              'rmb-floorplan-room__tag-bg',
              isRestricted && 'rmb-floorplan-room__tag-bg--restricted',
            )}
          />
          <text
            x={centerX}
            y={y + 22}
            textAnchor="middle"
            className={clsx(
              'rmb-floorplan-room__tag-text',
              isRestricted && 'rmb-floorplan-room__tag-text--restricted',
            )}
          >
            {tagText}
          </text>
        </g>
      )}

      {/* Nama Ruangan atau Sub-Zona Ruangan */}
      {subZones && subZones.length > 1 ? (
        (() => {
          const padX = 8;
          const innerX = x + padX;
          const innerWidth = width - padX * 2;
          const zoneTopY = y + 38;
          const zoneBottomY = y + height - 48;
          const zoneMidY = (zoneTopY + zoneBottomY) / 2;
          const colWidth = innerWidth / subZones.length;
          const subMaxChars = Math.max(10, Math.floor((colWidth - 8) / 6.2));

          return (
            <g>
              {subZones.slice(1).map((_, idx) => {
                const divX = innerX + colWidth * (idx + 1);
                return (
                  <line
                    key={`${room.id}-subdiv-${idx}`}
                    x1={divX}
                    y1={zoneTopY}
                    x2={divX}
                    y2={zoneBottomY}
                    className="rmb-floorplan-room__subzone-divider"
                  />
                );
              })}

              {subZones.map((zoneLabel, idx) => {
                const colCenterX = innerX + colWidth * (idx + 0.5);
                const zLines = wrapRoomLabel(zoneLabel, subMaxChars);
                const zLineStep = 13;
                const startZoneY =
                  zoneMidY - ((zLines.length - 1) * zLineStep) / 2 + 4;

                return (
                  <text
                    key={`${room.id}-subzone-${idx}`}
                    x={colCenterX}
                    y={startZoneY}
                    textAnchor="middle"
                    className="rmb-floorplan-room__subzone-label"
                  >
                    {zLines.map((line, lIdx) => (
                      <tspan
                        key={`${room.id}-subzone-${idx}-l-${lIdx}`}
                        x={colCenterX}
                        dy={lIdx === 0 ? 0 : zLineStep}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                );
              })}
            </g>
          );
        })()
      ) : (
        <text
          x={centerX}
          y={startY}
          textAnchor="middle"
          style={
            width < 110
              ? { fontSize: '10px' }
              : width < 180
                ? { fontSize: '11px' }
                : undefined
          }
          className="rmb-floorplan-room__title"
        >
          {lines.map((line, index) => (
            <tspan
              key={`${room.id}-line-${index}`}
              x={centerX}
              dy={index === 0 ? 0 : lineStep}
            >
              {line}
            </tspan>
          ))}
        </text>
      )}

      {/* Kode Resmi Ruangan */}
      <rect
        x={x + codePad}
        y={y + height - 38}
        width={Math.max(40, width - codePad * 2)}
        height="22"
        rx="6"
        className="rmb-floorplan-room__code-bg"
      />
      <text
        x={centerX}
        y={y + height - 23}
        textAnchor="middle"
        style={
          width < 110
            ? { fontSize: '8.5px' }
            : width < 130
              ? { fontSize: '9.5px' }
              : undefined
        }
        className="rmb-floorplan-room__code-text"
      >
        {width < 110 && room.shortCode ? room.shortCode : room.code}
      </text>
    </g>
  );
}

interface NonBookableSlotProps {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  roomNumber?: number;
  label: string;
  code?: string;
  note: string;
  doorEdge?: DoorEdge;
}

export function CourtyardNonBookableSlot({
  id,
  x,
  y,
  width,
  height,
  roomNumber,
  label,
  code,
  note,
  doorEdge = 'bottom-right',
}: NonBookableSlotProps) {
  const maxChars = Math.max(8, Math.floor((width - 14) / 7));
  const lines = wrapRoomLabel(label, maxChars);
  const centerX = x + width / 2;
  const narrow = width < 96;
  const lineStep = narrow ? 12 : 15;
  const baseTitleY = code ? y + 48 : height < 125 ? y + 46 : y + 60;
  const startY =
    lines.length === 1
      ? baseTitleY + 8
      : lines.length === 2
        ? baseTitleY
        : baseTitleY - 6;
  const badgeWidth = Math.max(58, Math.min(122, width - 10));

  return (
    <g aria-hidden="true">
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="8"
        className="rmb-floorplan-utility__box"
      />
      <path
        d={getDoorPath(x, y, width, height, doorEdge, 20)}
        fill="none"
        className="rmb-floorplan-utility__door"
      />
      {roomNumber !== undefined && (
        <>
          <circle
            cx={x + 21}
            cy={y + 21}
            r="11"
            className="rmb-floorplan-utility__num-bg"
          />
          <text
            x={x + 21}
            y={y + 25}
            textAnchor="middle"
            className="rmb-floorplan-utility__num-text"
          >
            {roomNumber}
          </text>
        </>
      )}
      <text
        x={centerX}
        y={startY}
        textAnchor="middle"
        style={
          narrow
            ? { fontSize: '9.5px' }
            : width < 185
              ? { fontSize: '11px' }
              : undefined
        }
        className="rmb-floorplan-utility__title"
      >
        {lines.map((line, index) => (
          <tspan
            key={`${id}-line-${index}`}
            x={centerX}
            dy={index === 0 ? 0 : lineStep}
          >
            {line}
          </tspan>
        ))}
      </text>
      {code && (
        <text
          x={centerX}
          y={y + height - 42}
          textAnchor="middle"
          style={narrow ? { fontSize: '8px' } : undefined}
          className="rmb-floorplan-utility__code"
        >
          {code}
        </text>
      )}
      <rect
        x={centerX - badgeWidth / 2}
        y={y + height - 32}
        width={badgeWidth}
        height={narrow ? 18 : 20}
        rx="9"
        className="rmb-floorplan-utility__tag-bg"
      />
      <text
        x={centerX}
        y={y + height - (narrow ? 20 : 18)}
        textAnchor="middle"
        style={
          narrow
            ? { fontSize: '7.5px' }
            : width < 120
              ? { fontSize: '8.5px' }
              : undefined
        }
        className="rmb-floorplan-utility__tag-text"
      >
        {note}
      </text>
    </g>
  );
}
