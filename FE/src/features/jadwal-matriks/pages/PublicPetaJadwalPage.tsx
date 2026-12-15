import {
  AlertCircle,
  BookOpen,
  Calendar,
  Clock,
  LogIn,
  Moon,
  MoreVertical,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { apiRequest, shouldUseBackendApi } from '../../../shared/api/client';
import {
  ALL_DAYS,
  buildDayTimeSlots,
  buildKbkNightTimeSlots,
  DEFAULT_RUANGAN,
  formatSemesterKelas,
  getProdiCardClass,
  getSegmentTimeRange,
  getSegmentVisualSpan,
  isKbkPos,
  isKbkRoom,
  KBK_ONLINE_ROOMS,
  KBK_POS_START,
  matchesProdiFilter,
  useJadwalStore,
  type DayName,
  type JadwalSegmen,
  type MataKuliah,
  type PengaturanWaktu,
  type RoomLoanOverlay,
  type Ruangan,
  type TemporaryScheduleOverlay,
} from '../../../shared/jadwal';
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  Input,
} from '../../../shared/ui';

type BuildingFilter =
  'ALL' | 'Gedung B' | 'Gedung E' | 'Smart Class & Lab' | 'Ruang Peminjaman';

type MatrixOverlayItem =
  | { kind: 'temp'; data: TemporaryScheduleOverlay }
  | { kind: 'loan'; data: RoomLoanOverlay };

interface PublicJadwalResponse {
  data?: {
    rooms?: Ruangan[];
    pengaturanWaktu?: PengaturanWaktu;
    courses?: MataKuliah[];
    temporaryChanges?: TemporaryScheduleOverlay[];
    roomLoans?: RoomLoanOverlay[];
  };
}

interface SlotOccupation {
  course: MataKuliah;
  segment: JadwalSegmen;
  isStart: boolean;
}

const PRODI_FILTERS = [
  'ALL',
  'PGSD',
  'PGPAUD',
  'TEKKOM',
  'RPL',
  'PMM',
  'MKDU',
] as const;

const BUILDING_OPTIONS: ReadonlyArray<readonly [BuildingFilter, string]> = [
  ['ALL', 'Semua 48'],
  ['Gedung B', 'Gedung B (1–18)'],
  ['Gedung E', 'Gedung E (19–22)'],
  ['Smart Class & Lab', 'Smart Class & Lab (23–37)'],
  ['Ruang Peminjaman', 'Ruang Peminjaman (38–48)'],
];

function getLecturerInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Drs\.|Prof\.|Ir\.|H\.|Hj\.)\s*/gi, '')
    .replace(/,.*$/, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function PublicPetaJadwalPage() {
  const store = useJadwalStore();

  const [publicData, setPublicData] = useState<{
    rooms: readonly Ruangan[];
    pengaturanWaktu: PengaturanWaktu;
    courses: MataKuliah[];
    temporaryChanges: TemporaryScheduleOverlay[];
    roomLoans: RoomLoanOverlay[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [dayFilter, setDayFilter] = useState<'ALL' | DayName>('ALL');
  const [buildingFilter, setBuildingFilter] = useState<BuildingFilter>('ALL');
  const [prodiFilter, setProdiFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailCourse, setDetailCourse] = useState<MataKuliah | null>(null);
  const [detailOverlay, setDetailOverlay] =
    useState<TemporaryScheduleOverlay | null>(null);

  const fetchPublicSchedule = useCallback(async () => {
    if (import.meta.env.MODE === 'test' || !shouldUseBackendApi()) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiRequest<PublicJadwalResponse>(
        '/api/v1/public/jadwal',
      );
      if (res.data) {
        setPublicData({
          rooms:
            Array.isArray(res.data.rooms) && res.data.rooms.length > 0
              ? res.data.rooms
              : DEFAULT_RUANGAN,
          pengaturanWaktu: res.data.pengaturanWaktu ?? store.pengaturanWaktu,
          courses: Array.isArray(res.data.courses) ? res.data.courses : [],
          temporaryChanges: Array.isArray(res.data.temporaryChanges)
            ? res.data.temporaryChanges
            : [],
          roomLoans: Array.isArray(res.data.roomLoans)
            ? res.data.roomLoans
            : [],
        });
        const now = new Date();
        setLastUpdated(
          now.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        );
      }
    } catch {
      setLoadError(
        'Gagal memuat peta jadwal terbaru dari server. Menampilkan data terakhir yang tersedia.',
      );
    } finally {
      setLoading(false);
    }
  }, [store.pengaturanWaktu]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPublicSchedule();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPublicSchedule]);

  const rooms = publicData?.rooms ?? store.rooms;
  const pengaturanWaktu = publicData?.pengaturanWaktu ?? store.pengaturanWaktu;
  const scheduledCourses = useMemo(
    () =>
      (publicData?.courses ?? store.scheduledCourses).filter(
        (c) => Array.isArray(c.segments) && c.segments.length > 0,
      ),
    [publicData?.courses, store.scheduledCourses],
  );
  const temporaryChanges =
    publicData?.temporaryChanges ?? store.temporaryChanges;
  const roomLoans = publicData?.roomLoans ?? store.roomLoans;

  const visibleDays = useMemo<DayName[]>(
    () => (dayFilter === 'ALL' ? [...ALL_DAYS] : [dayFilter]),
    [dayFilter],
  );

  const regularRooms = useMemo(
    () => rooms.filter((r) => !isKbkRoom(r.id)),
    [rooms],
  );

  const visibleRooms = useMemo(() => {
    if (buildingFilter === 'ALL') return regularRooms;
    return regularRooms.filter((r) => r.gedung === buildingFilter);
  }, [buildingFilter, regularRooms]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchedCourseIds = useMemo(() => {
    if (!normalizedQuery) return new Set<number>();
    const ids = new Set<number>();
    for (const course of scheduledCourses) {
      const haystack = [
        course.kode,
        course.nama,
        course.prodi,
        course.semester,
        course.kelas,
        course.dosen1?.nama ?? '',
        course.dosen2?.nama ?? '',
        course.ruangDisplay ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (haystack.includes(normalizedQuery)) {
        ids.add(course.id);
      }
    }
    return ids;
  }, [normalizedQuery, scheduledCourses]);

  const prodiScheduledCount = useMemo(() => {
    if (prodiFilter === 'ALL') return scheduledCourses.length;
    return scheduledCourses.filter((c) =>
      matchesProdiFilter(c.prodi, prodiFilter),
    ).length;
  }, [prodiFilter, scheduledCourses]);

  const slotOccupancy = useMemo(() => {
    const map = new Map<string, SlotOccupation>();
    for (const course of scheduledCourses) {
      for (const seg of course.segments) {
        if (isKbkPos(seg.pos) || isKbkRoom(seg.room)) continue;
        const span = getSegmentVisualSpan(
          seg.day,
          seg.pos,
          seg.len,
          Boolean(seg.includeBreak),
          pengaturanWaktu,
        );
        span.occupiedSlots.forEach((slotRow, idx) => {
          const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
          const key = `${seg.day}|${seg.room}|${posKey}`;
          map.set(key, {
            course,
            segment: seg,
            isStart: idx === 0,
          });
        });
      }
    }
    return map;
  }, [pengaturanWaktu, scheduledCourses]);

  const kbkSlotOccupancy = useMemo(() => {
    const map = new Map<string, SlotOccupation>();
    for (const course of scheduledCourses) {
      for (const seg of course.segments) {
        if (!isKbkPos(seg.pos) && !isKbkRoom(seg.room)) continue;
        for (let offset = 0; offset < seg.len; offset++) {
          const p = seg.pos + offset;
          const key = `${seg.day}|${seg.room}|${p}`;
          map.set(key, {
            course,
            segment: seg,
            isStart: offset === 0,
          });
        }
      }
    }
    return map;
  }, [scheduledCourses]);

  const kbkScheduledCount = useMemo(() => {
    const ids = new Set<number>();
    for (const occ of kbkSlotOccupancy.values()) {
      ids.add(occ.course.id);
    }
    return ids.size;
  }, [kbkSlotOccupancy]);

  const kbkNightSlots = useMemo(
    () => buildKbkNightTimeSlots(pengaturanWaktu),
    [pengaturanWaktu],
  );

  const tempOccupancy = useMemo(() => {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const map = new Map<
      string,
      {
        startItems: MatrixOverlayItem[];
        maxSpanLen: number;
        coveredByStart: boolean;
      }
    >();
    const allOverlays: MatrixOverlayItem[] = [
      ...temporaryChanges
        .filter((tc) => !tc.targetDate || tc.targetDate >= todayIso)
        .map((tc): MatrixOverlayItem => ({ kind: 'temp', data: tc })),
      ...roomLoans
        .filter((loan) => !loan.bookingDate || loan.bookingDate >= todayIso)
        .map((loan): MatrixOverlayItem => ({ kind: 'loan', data: loan })),
    ];

    for (const item of allOverlays) {
      const { day, room, pos, len, includeBreak } = item.data;
      const span = getSegmentVisualSpan(
        day,
        pos,
        len,
        Boolean(includeBreak),
        pengaturanWaktu,
      );
      span.occupiedSlots.forEach((slotRow, idx) => {
        const posKey = slotRow.isBreak ? 'BREAK' : String(slotRow.pos);
        const key = `${day}|${room}|${posKey}`;
        const existing = map.get(key) ?? {
          startItems: [],
          maxSpanLen: 1,
          coveredByStart: false,
        };
        if (idx === 0) {
          existing.startItems.push(item);
          existing.maxSpanLen = Math.max(
            existing.maxSpanLen,
            span.occupiedSlots.length,
          );
        } else {
          existing.coveredByStart = true;
        }
        map.set(key, existing);
      });
    }
    return map;
  }, [pengaturanWaktu, roomLoans, temporaryChanges]);

  function renderCourseCard(occ: SlotOccupation) {
    const timeRangeLabel = getSegmentTimeRange(
      occ.segment.day,
      occ.segment.pos,
      occ.segment.len,
      pengaturanWaktu,
      Boolean(occ.segment.includeBreak),
    ).label;
    const dosen1Label =
      occ.course.dosen1?.nama ??
      occ.course.dosen1?.display ??
      occ.course.kodeDosen1 ??
      '-';
    const dosen2Label = occ.course.dosen2
      ? occ.course.dosen2.nama || occ.course.dosen2.display
      : null;

    const matchesProdi = matchesProdiFilter(occ.course.prodi, prodiFilter);
    const isHighlighted =
      Boolean(normalizedQuery) && matchedCourseIds.has(occ.course.id);
    const isDimmed =
      !matchesProdi || (Boolean(normalizedQuery) && !isHighlighted);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setDetailCourse(occ.course)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setDetailCourse(occ.course);
          }
        }}
        className={`ds-course-card ${getProdiCardClass(occ.course.prodi)} ${
          isHighlighted
            ? 'ds-course-card--highlight'
            : isDimmed
              ? 'ds-course-card--dimmed'
              : ''
        }`.trim()}
        style={{
          height: '100%',
          minHeight: `${occ.segment.len * 58 - 8}px`,
          cursor: 'pointer',
        }}
        title={`${occ.course.kode} — ${occ.course.nama} (${formatSemesterKelas(occ.course.semester, occ.course.kelas)}) • Klik untuk detail`}
      >
        <div className="ds-course-card__top-row">
          <span className="ds-course-card__icon-circle" aria-hidden="true">
            <BookOpen size={12} strokeWidth={2.2} />
          </span>
          <span className="ds-course-card__prodi-tag">{occ.course.prodi}</span>
          <MoreVertical
            size={13}
            strokeWidth={2}
            className="ds-course-card__more-icon"
            aria-hidden="true"
          />
        </div>

        <div
          className="ds-course-card__title"
          style={{
            WebkitLineClamp: occ.segment.len >= 3 ? 3 : 2,
          }}
        >
          {occ.course.nama}
        </div>

        <div className="ds-course-card__meta">
          {occ.course.kode} •{' '}
          {formatSemesterKelas(occ.course.semester, occ.course.kelas)} (
          {occ.segment.len} SKS)
        </div>

        <div className="ds-course-card__time">
          <Clock
            size={11}
            strokeWidth={2}
            className="ds-course-card__time-icon"
            aria-hidden="true"
          />
          <span>{timeRangeLabel}</span>
        </div>

        {(occ.segment.badgeLabel || occ.segment.includeBreak) && (
          <div className="ds-course-card__flags">
            {occ.segment.badgeLabel && (
              <span className="ds-course-card__flag">
                {occ.segment.badgeLabel} Terpisah
              </span>
            )}
            {occ.segment.includeBreak && (
              <span className="ds-course-card__flag ds-course-card__flag--warn">
                Tabrak Istirahat
              </span>
            )}
          </div>
        )}

        <div className="ds-course-card__footer">
          <div className="ds-course-card__avatars" aria-hidden="true">
            <span className="ds-course-card__avatar ds-course-card__avatar--1">
              {getLecturerInitials(dosen1Label)}
            </span>
            {dosen2Label && (
              <span className="ds-course-card__avatar ds-course-card__avatar--2">
                {getLecturerInitials(dosen2Label)}
              </span>
            )}
          </div>
          <span className="ds-course-card__lecturer">
            {dosen1Label}
            {dosen2Label ? ` / ${dosen2Label}` : ''}
          </span>
        </div>
      </div>
    );
  }

  function renderOverlayCards(items: MatrixOverlayItem[]) {
    return items.map((entry) => {
      if (entry.kind === 'loan') {
        const loan = entry.data;
        const isLoanApproved =
          loan.status === 'completed' || loan.status === 'awaiting_item_return';
        const isPending = !isLoanApproved;
        const shortBadge = isPending ? 'Menunggu ACC' : 'Acara Ormawa';
        const overlayDetail: TemporaryScheduleOverlay = {
          id: loan.loanId,
          day: loan.day,
          room: loan.room,
          pos: loan.pos,
          len: loan.len,
          includeBreak: loan.includeBreak,
          targetDate: loan.bookingDate,
          courseCode: 'ORMAWA',
          courseName: loan.eventName,
          prodi: 'ORMAWA',
          semester: '',
          kelas: '',
          lecturerName: loan.picName,
          requesterName: loan.organizationName,
          timeDisplay: loan.timeDisplay,
          roomKode: loan.roomKode,
          reason: null,
          bookingKind: isPending ? 'org_pending' : 'org_approved',
          bookedBy: loan.organizationName,
          statusLabel: isPending ? 'Menunggu ACC Ormawa' : 'Acara Ormawa',
          eventName: loan.eventName,
        };

        return (
          <div
            key={`pub-loan-${loan.id}`}
            role="button"
            tabIndex={0}
            onClick={() => setDetailOverlay(overlayDetail)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDetailOverlay(overlayDetail);
              }
            }}
            className={`ds-course-card ds-temp-move-card ${isPending ? 'ds-temp-move-card--pending' : 'ds-temp-move-card--org'}`}
            title={`${shortBadge} (${loan.bookingDate}) • ${loan.eventName} • ${loan.organizationName} (Klik untuk detail)`}
          >
            <div
              className={`ds-temp-move-card__badge ${isPending ? 'ds-temp-move-card__badge--pending' : 'ds-temp-move-card__badge--org'}`}
            >
              {isPending ? (
                <AlertCircle
                  size={11}
                  strokeWidth={2.5}
                  style={{ flexShrink: 0 }}
                  aria-hidden="true"
                />
              ) : null}
              <span className="ds-temp-move-card__badge-text">
                {shortBadge}
              </span>
            </div>
            <div className="ds-course-card__header">
              {loan.organizationName}
            </div>
            <div className="ds-course-card__title">{loan.eventName}</div>
            <div className="ds-course-card__lecturer">
              {isPending
                ? `Booking: ${loan.organizationName}`
                : loan.bookingDate || loan.timeDisplay}
            </div>
          </div>
        );
      }

      const item = entry.data;
      const kind = item.bookingKind ?? 'temporary_approved';
      const isPending =
        kind === 'pj_pending' ||
        kind === 'pj_permanent_pending' ||
        kind === 'org_pending';
      const isOrg = kind === 'org_pending' || kind === 'org_approved';
      const shortBadge = isPending
        ? 'Menunggu ACC'
        : isOrg
          ? 'Acara Ormawa'
          : 'Pindah Sementara';

      const cardVariantClass = isPending
        ? 'ds-temp-move-card--pending'
        : isOrg
          ? 'ds-temp-move-card--org'
          : '';
      const badgeVariantClass = isPending
        ? 'ds-temp-move-card__badge--pending'
        : isOrg
          ? 'ds-temp-move-card__badge--org'
          : '';

      return (
        <div
          key={`pub-temp-${kind}-${item.id}`}
          role="button"
          tabIndex={0}
          onClick={() => setDetailOverlay(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setDetailOverlay(item);
            }
          }}
          className={`ds-course-card ds-temp-move-card ${cardVariantClass}`.trim()}
          title={`${shortBadge}${item.targetDate ? ` (${item.targetDate})` : ''} • ${item.eventName ?? item.courseName} (Klik untuk detail)`}
        >
          <div
            className={`ds-temp-move-card__badge ${badgeVariantClass}`.trim()}
          >
            {isPending ? (
              <AlertCircle
                size={11}
                strokeWidth={2.5}
                style={{ flexShrink: 0 }}
                aria-hidden="true"
              />
            ) : null}
            <span className="ds-temp-move-card__badge-text">{shortBadge}</span>
          </div>
          <div className="ds-course-card__header">
            {isOrg
              ? item.requesterName
              : `${item.courseCode} • ${formatSemesterKelas(item.semester, item.kelas)}`}
          </div>
          <div className="ds-course-card__title">
            {item.eventName ?? item.courseName}
          </div>
          <div className="ds-course-card__lecturer">
            {isPending
              ? `Booking: ${item.requesterName}`
              : item.targetDate || item.requesterName}
          </div>
        </div>
      );
    });
  }

  return (
    <div
      className="pub-peta-page"
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-neutral)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header className="pub-peta-topbar">
        <div className="pub-peta-topbar__inner">
          <div className="pub-peta-topbar__brand">
            <Link
              to="/peta-jadwal"
              className="pub-peta-topbar__logo-link"
              aria-label="Peta Jadwal UPI Kampus Cibiru"
            >
              <img
                src="/images/upi-cibiru-logo.png"
                alt="Universitas Pendidikan Indonesia Kampus Cibiru"
                className="pub-peta-topbar__logo"
              />
            </Link>
            <span className="pub-peta-topbar__divider" aria-hidden="true" />
            <div className="pub-peta-topbar__identity">
              <span className="pub-peta-topbar__eyebrow">
                <span className="pub-peta-topbar__dot" aria-hidden="true" />
                Layanan Informasi Akademik
              </span>
              <span className="pub-peta-topbar__title">
                Peta Jadwal &amp; Ruangan Publik
              </span>
            </div>
          </div>

          <div className="pub-peta-topbar__actions">
            {lastUpdated ? (
              <span className="pub-peta-topbar__sync">
                <Clock size={13} strokeWidth={2} aria-hidden="true" />
                <span>Diperbarui {lastUpdated} WIB</span>
              </span>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              shape="pill"
              disabled={loading}
              onClick={() => void fetchPublicSchedule()}
            >
              <RefreshCw
                size={14}
                strokeWidth={2}
                className={loading ? 'animate-spin' : undefined}
                aria-hidden="true"
              />
              <span>{loading ? 'Memuat...' : 'Muat Ulang'}</span>
            </Button>
            <Link
              to="/login"
              className={`ds-btn--primary ds-btn--sm ${buttonVariants({
                variant: 'primary',
                size: 'sm',
                shape: 'pill',
              })}`}
            >
              <LogIn size={14} strokeWidth={2} aria-hidden="true" />
              <span>Masuk Portal</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-page pub-peta-page__main">
        <section className="mx-card mx-header-card pub-peta-hero">
          <div className="mx-header-card__top">
            <div className="mx-header-card__info">
              <span className="mx-eyebrow-pill">
                Peta Jadwal Publik • Read-Only
              </span>
              <h1 className="mx-header-card__title">
                Peta Jadwal Perkuliahan &amp; Ruangan
              </h1>
              <p className="mx-header-card__desc">
                Pantau jadwal perkuliahan rutin, perpindahan ruang sementara,
                pengajuan menunggu ACC, dan acara Ormawa UPI Kampus Cibiru. Klik
                kartu jadwal untuk melihat detail lengkap.
              </p>
            </div>

            <div className="mx-header-card__primary-actions">
              <Badge tone="info">{rooms.length} Ruangan</Badge>
              <Badge tone="primary">
                {scheduledCourses.length} MK Terjadwal
              </Badge>
              {kbkScheduledCount > 0 ? (
                <button
                  type="button"
                  className="mx-chip-btn mx-chip-btn--kbk"
                  onClick={() =>
                    document
                      .getElementById('pub-kbk-malam-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                >
                  <Moon size={14} strokeWidth={2} aria-hidden="true" />
                  <span>KBK Malam ({kbkScheduledCount})</span>
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {loadError ? (
          <Alert tone="warning" role="status">
            {loadError}
          </Alert>
        ) : null}

        {/* Filter Hari, Gedung, Program Studi, dan Pencarian */}
        <Card style={{ padding: 'var(--space-4)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 'var(--space-1)',
              }}
            >
              <Button
                size="sm"
                variant={dayFilter === 'ALL' ? 'primary' : 'outline'}
                onClick={() => setDayFilter('ALL')}
              >
                Semua Hari
              </Button>
              {ALL_DAYS.map((day) => (
                <Button
                  key={day}
                  size="sm"
                  variant={dayFilter === day ? 'primary' : 'outline'}
                  onClick={() => setDayFilter(day)}
                >
                  {day}
                </Button>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 'var(--space-1)',
              }}
            >
              {BUILDING_OPTIONS.map(([val, label]) => (
                <Button
                  key={val}
                  size="sm"
                  variant={buildingFilter === val ? 'primary' : 'outline'}
                  onClick={() => setBuildingFilter(val)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          <div className="mx-prodi-filter-row">
            <div
              className="mx-prodi-tabs"
              role="group"
              aria-label="Filter Program Studi di Peta Jadwal Publik"
            >
              {PRODI_FILTERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`mx-prodi-tab ${
                    prodiFilter === p ? 'mx-prodi-tab--active' : ''
                  }`}
                  onClick={() => setProdiFilter(p)}
                >
                  {p === 'ALL' ? 'Semua Prodi' : p}
                </button>
              ))}
            </div>

            {prodiFilter !== 'ALL' ? (
              <span className="mx-prodi-count-pill">
                {prodiScheduledCount} MK {prodiFilter} terjadwal
              </span>
            ) : null}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 'var(--space-3)',
              marginTop: 'var(--space-3)',
              paddingTop: 'var(--space-3)',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <div style={{ flex: '1 1 280px', maxWidth: '420px' }}>
              <Input
                aria-label="Cari jadwal di peta publik"
                placeholder="Cari mata kuliah, kode, dosen, kelas, atau ruang..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {normalizedQuery ? (
              <>
                <Badge tone={matchedCourseIds.size > 0 ? 'primary' : 'danger'}>
                  {matchedCourseIds.size} MK ditemukan
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSearchQuery('')}
                >
                  Reset Pencarian
                </Button>
              </>
            ) : null}
          </div>
        </Card>

        {/* Read-Only Matrix Table */}
        <div className="ds-matrix-scroll">
          <table className="ds-matrix-table">
            <thead>
              <tr>
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-1 ds-matrix-corner"
                >
                  HARI
                </th>
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-2 ds-matrix-corner"
                >
                  JAM
                </th>
                <th
                  rowSpan={3}
                  className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-3 ds-matrix-corner"
                >
                  POS
                </th>
                {visibleRooms.map((r) => (
                  <th
                    key={`cat-${r.id}`}
                    className="ds-matrix-sticky-top-1 ds-matrix-room-cat"
                  >
                    {r.label}
                  </th>
                ))}
              </tr>
              <tr>
                {visibleRooms.map((r) => (
                  <th
                    key={`code-${r.id}`}
                    className="ds-matrix-sticky-top-2 ds-matrix-room-code"
                  >
                    {r.kode}
                  </th>
                ))}
              </tr>
              <tr>
                {visibleRooms.map((r) => (
                  <th
                    key={`num-${r.id}`}
                    className="ds-matrix-sticky-top-3 ds-matrix-room-num"
                  >
                    {r.urutan}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleDays.flatMap((day, dIdx) => {
                const slots = buildDayTimeSlots(day, pengaturanWaktu);
                const isAltDay = dIdx % 2 === 1;
                return [
                  <tr key={`banner-${day}`} className="ds-matrix-day-banner">
                    <td
                      colSpan={3}
                      className="ds-matrix-day-banner__sticky ds-matrix-sticky-col-1"
                    >
                      <Calendar
                        size={13}
                        style={{
                          display: 'inline',
                          verticalAlign: '-2px',
                          marginRight: '6px',
                        }}
                        aria-hidden="true"
                      />
                      <span>HARI {day}</span>
                    </td>
                    <td
                      colSpan={visibleRooms.length}
                      className="ds-matrix-day-banner__spacer"
                    >
                      HARI {day}
                    </td>
                  </tr>,
                  ...slots.map((slot, sIdx) => {
                    if (slot.isBreak) {
                      return (
                        <tr
                          key={`${day}-break`}
                          className="ds-matrix-break-row"
                        >
                          <td className="ds-matrix-sticky-col-1">
                            <span className="ds-matrix-day-pill">{day}</span>
                          </td>
                          <td className="ds-matrix-sticky-col-2">
                            {slot.label}
                          </td>
                          <td className="ds-matrix-sticky-col-3">-</td>
                          {visibleRooms.map((room) => {
                            const slotKey = `${day}|${room.id}|BREAK`;
                            const occ = slotOccupancy.get(slotKey);
                            const tempOcc = tempOccupancy.get(slotKey);
                            if (occ && !occ.isStart) return null;
                            if (
                              !occ &&
                              tempOcc &&
                              tempOcc.startItems.length === 0 &&
                              tempOcc.coveredByStart
                            ) {
                              return null;
                            }
                            const hasTempStart =
                              (tempOcc?.startItems.length ?? 0) > 0;
                            const cellRowSpan = occ
                              ? occ.segment.len
                              : hasTempStart
                                ? tempOcc?.maxSpanLen
                                : undefined;

                            return (
                              <td
                                key={slotKey}
                                rowSpan={cellRowSpan}
                                className="ds-matrix-slot ds-matrix-break-cell"
                              >
                                {occ ? renderCourseCard(occ) : null}
                                {hasTempStart && tempOcc
                                  ? renderOverlayCards(tempOcc.startItems)
                                  : null}
                                {!occ && !hasTempStart ? (
                                  <span className="ds-matrix-break-label">
                                    ISTIRAHAT
                                  </span>
                                ) : null}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    }

                    const pos = slot.pos ?? 1;
                    return (
                      <tr
                        key={`${day}-pos-${pos}`}
                        className={
                          isAltDay
                            ? 'ds-matrix-day-row--alt'
                            : 'ds-matrix-day-row'
                        }
                      >
                        <td
                          className={`ds-matrix-sticky-col-1 ${
                            sIdx === 0 ? 'ds-matrix-sticky-col-1--start' : ''
                          }`.trim()}
                        >
                          <span
                            className={`ds-matrix-day-pill ${
                              sIdx === 0
                                ? 'ds-matrix-day-pill--primary'
                                : 'ds-matrix-day-pill--sub'
                            }`}
                          >
                            {day}
                          </span>
                        </td>
                        <td className="ds-matrix-sticky-col-2">{slot.label}</td>
                        <td className="ds-matrix-sticky-col-3">{pos}</td>
                        {visibleRooms.map((room) => {
                          const slotKey = `${day}|${room.id}|${pos}`;
                          const occ = slotOccupancy.get(slotKey);
                          const tempOcc = tempOccupancy.get(slotKey);
                          if (occ && !occ.isStart) return null;
                          if (
                            !occ &&
                            tempOcc &&
                            tempOcc.startItems.length === 0 &&
                            tempOcc.coveredByStart
                          ) {
                            return null;
                          }
                          const hasTempStart =
                            (tempOcc?.startItems.length ?? 0) > 0;
                          const cellRowSpan = occ
                            ? occ.segment.len
                            : hasTempStart
                              ? tempOcc?.maxSpanLen
                              : undefined;

                          return (
                            <td
                              key={slotKey}
                              rowSpan={cellRowSpan}
                              className="ds-matrix-slot"
                            >
                              {occ ? renderCourseCard(occ) : null}
                              {hasTempStart && tempOcc
                                ? renderOverlayCards(tempOcc.startItems)
                                : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  }),
                ];
              })}
            </tbody>
          </table>
        </div>

        {/* Tabel Khusus Jadwal KBK — Malam Hari Online */}
        {kbkSlotOccupancy.size > 0 ? (
          <section
            id="pub-kbk-malam-section"
            aria-label="Tabel Khusus Jadwal KBK Malam Hari Online"
            className="ds-kbk-section"
          >
            <div className="ds-kbk-section__header">
              <div className="ds-kbk-section__title-wrap">
                <span className="ds-kbk-section__icon" aria-hidden="true">
                  <Moon size={16} />
                </span>
                <div>
                  <h4 style={{ margin: 0 }}>
                    Jadwal KBK — Malam Hari Online (19:00 – 21:30)
                  </h4>
                </div>
              </div>
            </div>

            <div className="ds-matrix-scroll ds-kbk-scroll">
              <table className="ds-matrix-table ds-kbk-table">
                <thead>
                  <tr>
                    <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-1 ds-matrix-corner">
                      HARI
                    </th>
                    <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-2 ds-matrix-corner">
                      JAM MALAM
                    </th>
                    <th className="ds-matrix-sticky-top-1 ds-matrix-sticky-col-3 ds-matrix-corner">
                      POS
                    </th>
                    {KBK_ONLINE_ROOMS.map((r) => (
                      <th
                        key={`kbk-${r.id}`}
                        className="ds-matrix-sticky-top-1 ds-matrix-room-code"
                      >
                        {r.kode}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleDays.flatMap((day) =>
                    kbkNightSlots.map((ns, nIdx) => {
                      const pos = ns.pos ?? KBK_POS_START;
                      return (
                        <tr key={`pub-kbk-${day}-${pos}`}>
                          <td className="ds-matrix-sticky-col-1">
                            <span
                              className={`ds-matrix-day-pill ${
                                nIdx === 0
                                  ? 'ds-matrix-day-pill--primary'
                                  : 'ds-matrix-day-pill--sub'
                              }`}
                            >
                              {day}
                            </span>
                          </td>
                          <td className="ds-matrix-sticky-col-2">{ns.label}</td>
                          <td className="ds-matrix-sticky-col-3">
                            M{pos - KBK_POS_START + 1}
                          </td>
                          {KBK_ONLINE_ROOMS.map((room) => {
                            const key = `${day}|${room.id}|${pos}`;
                            const occ = kbkSlotOccupancy.get(key);
                            if (occ && !occ.isStart) return null;
                            return (
                              <td
                                key={key}
                                rowSpan={occ ? occ.segment.len : undefined}
                                className="ds-matrix-slot"
                              >
                                {occ ? renderCourseCard(occ) : null}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </main>

      {/* Modal Detail Mata Kuliah (Read-Only) */}
      {detailCourse ? (
        <div
          className="ds-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailCourse(null)}
        >
          <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 'var(--space-2)',
                flexWrap: 'wrap',
              }}
            >
              <Badge tone="primary">
                {detailCourse.prodi} • Semester {detailCourse.semester} • Kelas{' '}
                {detailCourse.kelas}
              </Badge>
              <Badge tone="success">{detailCourse.sksDisplay} SKS</Badge>
            </div>

            <h5
              style={{
                marginTop: 'var(--space-3)',
                marginBottom: 'var(--space-1)',
              }}
            >
              {detailCourse.kode} — {detailCourse.nama}
            </h5>

            <div
              style={{
                marginTop: 'var(--space-3)',
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border)',
                fontSize: 'var(--text-body-sm-size)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <div>
                <strong>Hari &amp; Jam:</strong> {detailCourse.hariDisplay},{' '}
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {detailCourse.timeDisplay}
                </span>
              </div>
              <div>
                <strong>Ruangan:</strong>{' '}
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {detailCourse.ruangDisplay}
                </span>
              </div>
              <div>
                <strong>Dosen 1:</strong>{' '}
                {detailCourse.dosen1?.nama ?? detailCourse.rawDosen1 ?? '-'}
              </div>
              {detailCourse.dosen2 ? (
                <div>
                  <strong>Dosen 2:</strong> {detailCourse.dosen2.nama}
                </div>
              ) : null}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: 'var(--space-4)',
              }}
            >
              <Button variant="primary" onClick={() => setDetailCourse(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Detail Booking / Pindah Sementara / Acara Ormawa (Read-Only) */}
      {detailOverlay ? (
        <div
          className="ds-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailOverlay(null)}
        >
          <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const kind = detailOverlay.bookingKind ?? 'temporary_approved';
              const isPending =
                kind === 'pj_pending' ||
                kind === 'pj_permanent_pending' ||
                kind === 'org_pending';
              const isOrg = kind === 'org_pending' || kind === 'org_approved';
              const bookerLabel =
                detailOverlay.bookedBy ?? detailOverlay.requesterName;

              return (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 'var(--space-2)',
                    }}
                  >
                    <Badge
                      tone={
                        isPending ? 'accent' : isOrg ? 'secondary' : 'primary'
                      }
                    >
                      {detailOverlay.statusLabel ??
                        (isPending
                          ? 'Menunggu ACC'
                          : isOrg
                            ? 'Acara Ormawa'
                            : 'Pindah Sementara')}
                    </Badge>
                    {detailOverlay.targetDate ? (
                      <Badge tone="secondary">
                        Tanggal: {detailOverlay.targetDate}
                      </Badge>
                    ) : null}
                  </div>

                  {isPending ? (
                    <Alert tone="info" style={{ marginTop: 'var(--space-3)' }}>
                      <strong>Sedang dibooking oleh {bookerLabel}</strong>
                    </Alert>
                  ) : null}

                  <h5
                    style={{
                      marginTop: 'var(--space-3)',
                      marginBottom: 'var(--space-1)',
                    }}
                  >
                    {isOrg
                      ? (detailOverlay.eventName ?? detailOverlay.courseName)
                      : `${detailOverlay.courseCode} — ${detailOverlay.courseName}`}
                  </h5>

                  <div
                    style={{
                      marginTop: 'var(--space-3)',
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-surface-muted)',
                      border: '1px solid var(--color-border)',
                      fontSize: 'var(--text-body-sm-size)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--space-2)',
                    }}
                  >
                    <div>
                      <strong>Hari &amp; Jam:</strong> {detailOverlay.day},{' '}
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {detailOverlay.timeDisplay}
                      </span>
                    </div>
                    {detailOverlay.targetDate ? (
                      <div>
                        <strong>Tanggal Berlaku:</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)' }}>
                          {detailOverlay.targetDate}
                        </span>
                      </div>
                    ) : null}
                    <div>
                      <strong>Ruangan:</strong>{' '}
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {detailOverlay.roomKode}
                      </span>
                    </div>
                    <div>
                      <strong>{isOrg ? 'PIC Kegiatan' : 'Dosen'}:</strong>{' '}
                      {detailOverlay.lecturerName}
                    </div>
                    <div>
                      <strong>{isOrg ? 'Organisasi' : 'Pemohon PJ'}:</strong>{' '}
                      {detailOverlay.requesterName}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      marginTop: 'var(--space-4)',
                    }}
                  >
                    <Button
                      variant="primary"
                      onClick={() => setDetailOverlay(null)}
                    >
                      Tutup
                    </Button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      ) : null}
    </div>
  );
}
