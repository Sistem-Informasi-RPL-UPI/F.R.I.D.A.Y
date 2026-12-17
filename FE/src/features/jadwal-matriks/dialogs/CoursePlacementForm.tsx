import {
  ALL_DAYS,
  getMorningMaxPos,
  getTotalPosForDay,
  isKbkPos,
  isKbkRoom,
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  useJadwalRooms,
  useJadwalTime,
  type DayName,
} from '../../../shared/jadwal';
import {
  FormField,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui';
import type { MatrixFilterState } from '../hooks/useMatrixFilters';
import type { MatrixOccupancy } from '../hooks/useMatrixOccupancy';
import type { MatrixPlacement } from '../hooks/useMatrixPlacement';

interface CoursePlacementFormProps {
  filters: MatrixFilterState;
  occupancy: MatrixOccupancy;
  placement: MatrixPlacement;
}
export function CoursePlacementForm({
  filters,
  occupancy,
  placement,
}: CoursePlacementFormProps) {
  const { rooms } = useJadwalRooms();
  const { pengaturanWaktu } = useJadwalTime();
  const {
    quickDay,
    setQuickDay,
    quickRoom,
    setQuickRoom,
    quickPos,
    setQuickPos,
  } = placement;
  const { kbkNightSlots } = occupancy;
  const { matrixRooms } = filters;
  return (
    <div className="mx-detail-modal__slot-grid">
      <FormField id="q-day" label="Hari">
        <Select
          value={quickDay}
          onValueChange={(val) => {
            if (!val) return;
            const nextDay = val as DayName;
            setQuickDay(nextDay);
            if (!isKbkRoom(quickRoom)) {
              setQuickPos((prev) => Math.min(prev, getTotalPosForDay(nextDay)));
            }
          }}
        >
          <SelectTrigger id="q-day" aria-label="Hari">
            <SelectValue>{(val: string | null) => val ?? ''}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {ALL_DAYS.map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="q-room" label="Ruangan (1–48) / KBK Online">
        <Select
          value={String(quickRoom)}
          onValueChange={(val) => {
            if (!val) return;
            const nextRoom = Number(val);
            setQuickRoom(nextRoom);
            if (isKbkRoom(nextRoom)) {
              setQuickPos((prev) => (isKbkPos(prev) ? prev : KBK_POS_START));
            } else {
              setQuickPos((prev) =>
                isKbkPos(prev)
                  ? 1
                  : Math.min(prev, getTotalPosForDay(quickDay)),
              );
            }
          }}
        >
          <SelectTrigger id="q-room" aria-label="Ruangan (1–48) / KBK Online">
            <SelectValue>
              {(val: string | null) => {
                if (!val) return '';
                const phys =
                  matrixRooms.find((r) => String(r.id) === val) ??
                  rooms.find((r) => String(r.id) === val);
                if (phys) return `#${phys.urutan} ${phys.kode} (${phys.label})`;
                const kbk = KBK_ONLINE_ROOMS.find((r) => String(r.id) === val);
                if (kbk) return `${kbk.kode} (${kbk.label})`;
                return val;
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Ruang Fisik (1–48)</SelectLabel>
              {matrixRooms.map((r) => (
                <SelectItem key={r.id} value={String(r.id)}>
                  #{r.urutan} {r.kode} ({r.label})
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>KBK Malam Online (19:00–21:30)</SelectLabel>
              {KBK_ONLINE_ROOMS.map((r) => (
                <SelectItem key={r.id} value={String(r.id)}>
                  {r.kode} ({r.label})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </FormField>

      <FormField
        id="q-pos"
        label={
          isKbkRoom(quickRoom)
            ? 'Pos Awal Malam (M1–M3)'
            : `Pos Awal (1–${getTotalPosForDay(quickDay)})`
        }
      >
        <Select
          value={String(quickPos)}
          onValueChange={(val) => {
            if (val !== null) setQuickPos(Number(val));
          }}
        >
          <SelectTrigger
            id="q-pos"
            aria-label={
              isKbkRoom(quickRoom)
                ? 'Pos Awal Malam (M1–M3)'
                : `Pos Awal (1–${getTotalPosForDay(quickDay)})`
            }
          >
            <SelectValue>
              {(val: string | null) => {
                if (val === null) return '';
                const p = Number(val);
                if (isKbkRoom(quickRoom)) {
                  const matched = kbkNightSlots.find(
                    (ns) => (ns.pos ?? KBK_POS_START) === p,
                  );
                  return matched
                    ? `Malam M${p - KBK_POS_START + 1} (${matched.label})`
                    : `Malam M${p - KBK_POS_START + 1}`;
                }
                return p === 0 ? 'Istirahat (1 SKS)' : `Pos ${p}`;
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {isKbkRoom(quickRoom)
              ? kbkNightSlots.map((ns) => {
                  const p = ns.pos ?? KBK_POS_START;
                  return (
                    <SelectItem key={p} value={String(p)}>
                      Malam M{p - KBK_POS_START + 1} ({ns.label})
                    </SelectItem>
                  );
                })
              : (() => {
                  const morningMax = getMorningMaxPos(
                    quickDay,
                    pengaturanWaktu,
                  );
                  const totalPos = getTotalPosForDay(quickDay);
                  const options = [];
                  for (let p = 1; p <= morningMax; p++) {
                    options.push(
                      <SelectItem key={p} value={String(p)}>
                        Pos {p}
                      </SelectItem>,
                    );
                  }
                  options.push(
                    <SelectItem key="break" value="0">
                      Istirahat (1 SKS)
                    </SelectItem>,
                  );
                  for (let p = morningMax + 1; p <= totalPos; p++) {
                    options.push(
                      <SelectItem key={p} value={String(p)}>
                        Pos {p}
                      </SelectItem>,
                    );
                  }
                  return options;
                })()}
          </SelectContent>
        </Select>
      </FormField>
    </div>
  );
}
