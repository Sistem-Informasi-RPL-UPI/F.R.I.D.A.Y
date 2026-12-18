import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  GitBranch,
  GraduationCap,
  Info,
  LayoutDashboard,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Sparkles,
  Table2,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterToolbar,
  FormSection,
  LoadingState,
  StatusBadge,
  createDataTableColumnHelper,
  type SemanticStatus,
} from '@/shared/components';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Avatar,
  AvatarFallback,
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Code,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FormField,
  Heading,
  Input,
  Label,
  Pagination,
  PillButton,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
  TimePicker,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui';

const BRAND_SWATCHES = [
  {
    name: 'Vibrant Blue',
    hex: '#0101B7',
    token: '--color-primary',
    role: 'Primary',
  },
  {
    name: 'Dreamy',
    hex: '#8DCCF1',
    token: '--color-secondary',
    role: 'Secondary',
  },
  {
    name: 'WarmY',
    hex: '#FFD166',
    token: '--color-accent',
    role: 'Accent',
  },
  {
    name: 'Alice',
    hex: '#F2F7FF',
    token: '--color-neutral',
    role: 'Neutral',
  },
] as const;

const INK_AND_SURFACE_SWATCHES = [
  { name: 'Pure White', token: '--color-surface', role: 'Card & Modal' },
  {
    name: 'Surface Muted',
    token: '--color-surface-muted',
    role: 'Area Sekunder',
  },
  {
    name: 'Deep Navy',
    token: '--color-ink-primary',
    role: 'Heading & Teks Utama',
  },
  {
    name: 'Slate Medium',
    token: '--color-ink-secondary',
    role: 'Paragraf Sekunder',
  },
  { name: 'Slate Light', token: '--color-ink-muted', role: 'Metadata & Hint' },
  { name: 'Ice Border', token: '--color-border', role: 'Border & Divider' },
] as const;

const SEMANTIC_SWATCHES = [
  {
    name: 'Success',
    token: '--color-success',
    soft: '--color-success-soft',
    desc: 'Data berhasil disimpan / disetujui',
  },
  {
    name: 'Warning',
    token: '--color-warning',
    soft: '--color-warning-soft',
    desc: 'Menunggu verifikasi atau perhatian',
  },
  {
    name: 'Danger',
    token: '--color-danger',
    soft: '--color-danger-soft',
    desc: 'Ditolak, konflik, atau aksi berisiko',
  },
  {
    name: 'Info',
    token: '--color-info',
    soft: '--color-info-soft',
    desc: 'Informasi tambahan & status gedung',
  },
] as const;

const PRODI_SWATCHES = [
  {
    name: 'PGSD',
    main: '--color-prodi-pgsd',
    soft: '--color-prodi-pgsd-soft',
    border: '--color-prodi-pgsd-border',
  },
  {
    name: 'PGPAUD',
    main: '--color-prodi-pgpaud',
    soft: '--color-prodi-pgpaud-soft',
    border: '--color-prodi-pgpaud-border',
  },
  {
    name: 'RPL',
    main: '--color-prodi-rpl',
    soft: '--color-prodi-rpl-soft',
    border: '--color-prodi-rpl-border',
  },
  {
    name: 'PMM',
    main: '--color-prodi-pmm',
    soft: '--color-prodi-pmm-soft',
    border: '--color-prodi-pmm-border',
  },
  {
    name: 'Teknik Komputer',
    main: '--color-prodi-tekkom',
    soft: '--color-prodi-tekkom-soft',
    border: '--color-prodi-tekkom-border',
  },
  {
    name: 'MKDU',
    main: '--color-prodi-mkdu',
    soft: '--color-prodi-mkdu-soft',
    border: '--color-prodi-mkdu-border',
  },
  {
    name: 'Online / Daring',
    main: '--color-online-teal',
    soft: '--color-online-teal-soft',
    border: '--color-online-teal-border',
  },
] as const;

const MAP_SWATCHES = [
  { name: 'Map Canvas', token: '--map-bg' },
  { name: 'Map Road', token: '--map-road' },
  { name: 'Park Fill', token: '--map-park-fill' },
  { name: 'Water Fill', token: '--map-water-fill' },
  { name: 'Facility Fill', token: '--map-facility-fill' },
] as const;

const SPACING_TOKENS = [
  { token: '--space-1', px: '4px' },
  { token: '--space-2', px: '8px' },
  { token: '--space-3', px: '12px' },
  { token: '--space-4', px: '16px' },
  { token: '--space-6', px: '24px' },
  { token: '--space-8', px: '32px' },
  { token: '--space-12', px: '48px' },
  { token: '--space-16', px: '64px' },
  { token: '--space-20', px: '80px' },
  { token: '--space-24', px: '96px' },
] as const;

const RADIUS_TOKENS = [
  { token: '--radius-sm', size: '8px', usage: 'Input & Select' },
  { token: '--radius-md', size: '12px', usage: 'Button & Alert' },
  { token: '--radius-lg', size: '16px', usage: 'Card & Dialog' },
  { token: '--radius-xl', size: '24px', usage: 'Panel Besar' },
  { token: '--radius-pill', size: '9999px', usage: 'Badge & Filter' },
] as const;

const SHADOW_TOKENS = [
  { token: '--shadow-xs', usage: 'Card datar' },
  { token: '--shadow-sm', usage: 'Elemen ringan' },
  { token: '--shadow-md', usage: 'Card & dropdown' },
  { token: '--shadow-lg', usage: 'Dialog & popover' },
] as const;

interface SampleRoomRow {
  code: string;
  name: string;
  building: string;
  capacity: number;
  status: SemanticStatus;
}

const SAMPLE_ROOMS: SampleRoomRow[] = [
  {
    code: 'B3.001',
    name: 'Lab Rekayasa Perangkat Lunak',
    building: 'Gedung B',
    capacity: 40,
    status: 'scheduled',
  },
  {
    code: 'E2.005',
    name: 'Ruang Kuliah Terpadu 05',
    building: 'Gedung E',
    capacity: 50,
    status: 'approved',
  },
  {
    code: 'A1.002',
    name: 'Aula Kampus Cibiru',
    building: 'Gedung A',
    capacity: 250,
    status: 'pending',
  },
  {
    code: 'C2.004',
    name: 'Studio Microteaching',
    building: 'Gedung C',
    capacity: 30,
    status: 'active',
  },
  {
    code: 'D1.003',
    name: 'Lab Jaringan Komputer',
    building: 'Gedung D',
    capacity: 36,
    status: 'rejected',
  },
  {
    code: 'E1.001',
    name: 'Ruang Seminar Akademik',
    building: 'Gedung E',
    capacity: 80,
    status: 'info',
  },
];

const columnHelper = createDataTableColumnHelper<SampleRoomRow>();
const SAMPLE_ROOM_COLUMNS = [
  columnHelper.accessor('code', {
    header: 'Kode',
    cell: (info) => <Code>{info.getValue()}</Code>,
  }),
  columnHelper.accessor('name', {
    header: 'Nama Fasilitas',
  }),
  columnHelper.accessor('building', {
    header: 'Gedung',
  }),
  columnHelper.accessor('capacity', {
    header: 'Kapasitas',
    cell: (info) => `${info.getValue()} orang`,
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <StatusBadge status={info.getValue()} />,
  }),
];

const SPECIALIZED_COMPONENTS = [
  {
    name: 'Facility Map',
    desc: 'Denah interaktif Kampus UPI Cibiru dengan token --map-* khusus.',
    icon: Building2,
    route: '/pj/ruangan',
  },
  {
    name: 'Schedule Matrix',
    desc: 'Matriks jadwal 37 ruangan dengan palet warna Program Studi.',
    icon: Table2,
    route: '/admin/jadwal/matriks',
  },
  {
    name: 'MindMap Canvas',
    desc: 'Visualisasi mind mapping penjadwalan berbasis React Flow.',
    icon: GitBranch,
    route: '/mind-mapping',
  },
  {
    name: 'Booking Calendar',
    desc: 'Kalender & timeline ketersediaan peminjaman ruangan.',
    icon: CalendarDays,
    route: '/organisasi/ruangan',
  },
  {
    name: 'Academic Dashboard',
    desc: 'Ringkasan aktivitas akademik, barang, dan pengajuan jadwal.',
    icon: LayoutDashboard,
    route: '/admin/dashboard',
  },
  {
    name: 'Verification Panel',
    desc: 'Panel verifikasi dokumen SPM/SIK dan persetujuan admin.',
    icon: ShieldCheck,
    route: '/admin/peminjaman-ruangan',
  },
] as const;

export function DesignSystemPage() {
  const [selectedBuilding, setSelectedBuilding] = useState<string>('gedung-b');
  const [sampleDate, setSampleDate] = useState('2026-12-11');
  const [sampleTime, setSampleTime] = useState('08:30');
  const [agreeRules, setAgreeRules] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [bookingScope, setBookingScope] = useState('kuliah');
  const [currentPage, setCurrentPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-10 pb-12">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">Design System v2.0</Badge>
              <Badge tone="secondary">Base UI + Tailwind v4</Badge>
            </div>
            <Heading as="h1" size="h4" className="m-0">
              SIPPP UI Design System &amp; Component Library
            </Heading>
            <Text size="md" tone="secondary" className="max-w-2xl">
              Single Source of Truth untuk design tokens, tipografi, primitive
              Base UI, komponen shared, dan panduan implementasi antarmuka SIPPP
              (Sistem Informasi Pemetaan Perpindahan dan Peminjaman).
            </Text>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/">
              <Button variant="outline">Kembali ke Beranda</Button>
            </Link>
          </div>
        </header>

        {/* 01. Brand Identity */}
        <section aria-labelledby="ds-brand" className="flex flex-col gap-4">
          <Heading id="ds-brand" as="h2" size="h5">
            01. Brand Identity
          </Heading>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Wordmark pada Latar Terang</CardTitle>
                <CardDescription>
                  Lexend Bold (700), tracking -0.02em, clear space minimal 16px
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-dashed border-border-strong bg-neutral p-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/upi-cibiru-logo.png"
                      alt="Logo SIPPP UPI Kampus Cibiru"
                      className="h-8 w-auto object-contain"
                    />
                    <span className="font-heading text-[length:var(--text-h5-size)] font-bold tracking-[-0.02em] text-primary">
                      SIPPP
                    </span>
                  </div>
                  <Code>16px safe area</Code>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-primary text-ink-inverse border-primary">
              <CardHeader>
                <CardTitle className="text-ink-inverse">
                  Wordmark pada Header Gelap
                </CardTitle>
                <CardDescription className="text-ink-inverse/80">
                  Kontras Pure White di atas Vibrant Blue (--color-primary)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-ink-inverse/30 bg-primary-active p-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center rounded-lg bg-white/95 px-2 py-1">
                      <img
                        src="/images/upi-cibiru-logo.png"
                        alt="Logo SIPPP UPI Kampus Cibiru"
                        className="h-6 w-auto object-contain"
                      />
                    </span>
                    <span className="font-heading text-[length:var(--text-h5-size)] font-bold tracking-[-0.02em] text-ink-inverse">
                      SIPPP
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption-size)] font-semibold text-ink-inverse/90">
                    <GraduationCap className="size-4" aria-hidden="true" />
                    UPI Kampus Cibiru
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 02. Color Palette */}
        <section aria-labelledby="ds-colors" className="flex flex-col gap-5">
          <Heading id="ds-colors" as="h2" size="h5">
            02. Color Palette
          </Heading>

          <div className="flex flex-col gap-3">
            <Text
              size="sm"
              tone="secondary"
              className="font-semibold uppercase tracking-wider"
            >
              Brand Palette
            </Text>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {BRAND_SWATCHES.map((swatch) => (
                <Card key={swatch.hex} className="overflow-hidden p-0">
                  <div
                    className="h-24 border-b border-border"
                    style={{ backgroundColor: `var(${swatch.token})` }}
                  />
                  <div className="p-4">
                    <div className="font-heading font-bold text-ink-primary">
                      {swatch.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[length:var(--text-body-sm-size)] text-ink-muted">
                      <span>{swatch.hex}</span>
                      <Code>{swatch.token}</Code>
                    </div>
                    <div className="mt-2 text-[length:var(--text-body-sm-size)] font-semibold text-ink-secondary">
                      {swatch.role}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Ink &amp; Border Palette</CardTitle>
                <CardDescription>
                  Hierarki teks dan garis pemisah utama
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {INK_AND_SURFACE_SWATCHES.map((item) => (
                  <div
                    key={item.token}
                    className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-border p-2.5"
                  >
                    <span
                      className="size-8 shrink-0 rounded-[var(--radius-sm)] border border-border-strong"
                      style={{ backgroundColor: `var(${item.token})` }}
                    />
                    <div className="min-w-0">
                      <div className="text-[length:var(--text-body-sm-size)] font-semibold text-ink-primary truncate">
                        {item.name}
                      </div>
                      <div className="text-[length:var(--text-caption-size)] text-ink-muted truncate">
                        {item.role}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Semantic Status Colors</CardTitle>
                <CardDescription>
                  Digunakan berdasarkan makna status akademik &amp; verifikasi
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SEMANTIC_SWATCHES.map((item) => (
                  <div
                    key={item.token}
                    className="flex flex-col gap-1.5 rounded-[var(--radius-sm)] border border-border p-3"
                    style={{ backgroundColor: `var(${item.soft})` }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-heading text-[length:var(--text-body-sm-size)] font-bold"
                        style={{ color: `var(${item.token})` }}
                      >
                        {item.name}
                      </span>
                      <Code>{item.token}</Code>
                    </div>
                    <span className="text-[length:var(--text-caption-size)] text-ink-secondary">
                      {item.desc}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Program Studi &amp; Campus Map Tokens</CardTitle>
              <CardDescription>
                Token khusus matriks jadwal dan denah vektor Kampus UPI Cibiru
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                {PRODI_SWATCHES.map((prodi) => (
                  <span
                    key={prodi.name}
                    className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border px-3 py-1.5 text-[length:var(--text-body-sm-size)] font-semibold"
                    style={{
                      backgroundColor: `var(${prodi.soft})`,
                      borderColor: `var(${prodi.border})`,
                      color: `var(${prodi.main})`,
                    }}
                  >
                    <span
                      className="size-2.5 rounded-[var(--radius-pill)]"
                      style={{ backgroundColor: `var(${prodi.main})` }}
                    />
                    {prodi.name}
                  </span>
                ))}
              </div>
              <Separator />
              <div className="flex flex-wrap gap-3">
                {MAP_SWATCHES.map((item) => (
                  <div
                    key={item.token}
                    className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5"
                  >
                    <span
                      className="size-4 rounded-[4px] border border-border-strong"
                      style={{ backgroundColor: `var(${item.token})` }}
                    />
                    <span className="text-[length:var(--text-caption-size)] font-medium text-ink-secondary">
                      {item.name}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 03. Typography */}
        <section
          aria-labelledby="ds-typography"
          className="flex flex-col gap-4"
        >
          <Heading id="ds-typography" as="h2" size="h5">
            03. Typography
          </Heading>
          <Card>
            <CardContent className="flex flex-col gap-3">
              <Heading as="h1" size="h1">
                Heading 1 — 56px / 61.6px
              </Heading>
              <Heading as="h2" size="h2">
                Heading 2 — 48px / 52.8px
              </Heading>
              <Heading as="h3" size="h3">
                Heading 3 — 40px / 44px
              </Heading>
              <Heading as="h4" size="h4">
                Heading 4 — 32px / 35.2px
              </Heading>
              <Heading as="h5" size="h5">
                Heading 5 — 24px / 26.4px
              </Heading>
              <Heading as="h6" size="h6">
                Heading 6 — 20px / 22px
              </Heading>
              <Separator className="my-2" />
              <Text size="lg">Large Text — 24px (Plus Jakarta Sans)</Text>
              <Text size="md">Normal Text — 16px (Plus Jakarta Sans)</Text>
              <Text size="sm" tone="secondary">
                Small Text — 13px (Plus Jakarta Sans)
              </Text>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Text size="sm" tone="muted" as="span">
                  Monospace Codes:
                </Text>
                <Code>B3.001</Code>
                <Code>07:00 - 09:30</Code>
                <Code>NIM 2201234</Code>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 04. Spacing */}
        <section aria-labelledby="ds-spacing" className="flex flex-col gap-4">
          <Heading id="ds-spacing" as="h2" size="h5">
            04. Spacing
          </Heading>
          <Card>
            <CardHeader>
              <CardTitle>Skala Spacing Berbasis 4px</CardTitle>
              <CardDescription>
                Seluruh margin, padding, dan gap mengacu pada token --space-*
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {SPACING_TOKENS.map((item) => (
                <div
                  key={item.token}
                  className="flex items-center gap-4 text-[length:var(--text-body-sm-size)]"
                >
                  <div className="w-28 shrink-0">
                    <Code>{item.token}</Code>
                  </div>
                  <div className="w-12 shrink-0 font-mono text-ink-muted tabular-nums">
                    {item.px}
                  </div>
                  <div
                    className="h-3 rounded-[var(--radius-pill)] bg-primary"
                    style={{ width: `var(${item.token})` }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        {/* 05. Radius & Shadows */}
        <section
          aria-labelledby="ds-radius-shadows"
          className="flex flex-col gap-4"
        >
          <Heading id="ds-radius-shadows" as="h2" size="h5">
            05. Radius &amp; Shadows
          </Heading>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Border Radius</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {RADIUS_TOKENS.map((item) => (
                  <div
                    key={item.token}
                    className="flex flex-col items-center justify-center border border-border-strong bg-primary-tint p-4 text-center"
                    style={{ borderRadius: `var(${item.token})` }}
                  >
                    <span className="font-heading text-[length:var(--text-body-sm-size)] font-bold text-primary">
                      {item.size}
                    </span>
                    <span className="mt-1 text-[length:var(--text-caption-size)] text-ink-secondary">
                      {item.usage}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Elevation &amp; Shadows</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {SHADOW_TOKENS.map((item) => (
                  <div
                    key={item.token}
                    className="flex flex-col justify-between rounded-[var(--radius-md)] border border-border bg-surface p-4"
                    style={{ boxShadow: `var(${item.token})` }}
                  >
                    <Code>{item.token}</Code>
                    <span className="mt-2 text-[length:var(--text-body-sm-size)] text-ink-secondary">
                      {item.usage}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 06. Buttons */}
        <section aria-labelledby="ds-buttons" className="flex flex-col gap-4">
          <Heading id="ds-buttons" as="h2" size="h5">
            06. Buttons
          </Heading>
          <Card>
            <CardContent className="flex flex-col gap-6">
              <div>
                <Text size="sm" tone="muted" className="mb-2.5 font-semibold">
                  Variants
                </Text>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="accent">Accent</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                  <Button variant="link">Link Action</Button>
                </div>
              </div>

              <Separator />

              <div>
                <Text size="sm" tone="muted" className="mb-2.5 font-semibold">
                  Sizes, Pill &amp; States
                </Text>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm">Small</Button>
                  <Button size="default">Default</Button>
                  <Button size="lg">Large</Button>
                  <Button size="icon" aria-label="Tambah item">
                    <Plus className="size-4" aria-hidden="true" />
                  </Button>
                  <PillButton variant="primary">Pill Action</PillButton>
                  <Button isLoading>Menyimpan</Button>
                  <Button disabled>Disabled</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 07. Form Controls */}
        <section aria-labelledby="ds-forms" className="flex flex-col gap-4">
          <Heading id="ds-forms" as="h2" size="h5">
            07. Form Controls
          </Heading>
          <FormSection
            title="Contoh Pengajuan Fasilitas"
            description="Menggunakan label eksplisit, Base UI controls, dan validasi terhubung"
          >
            <FormField
              id="ds-sample-room"
              label="Kode Ruangan *"
              hint="Format: Gedung.NomorRuang (contoh: B3.001)"
            >
              <Input id="ds-sample-room" placeholder="Contoh: R.201" />
            </FormField>

            <FormField
              id="ds-sample-error"
              label="Kapasitas Peserta"
              error="Kapasitas melebihi batas maksimal ruangan (40 orang)."
            >
              <Input
                id="ds-sample-error"
                defaultValue="65"
                hasError
                aria-describedby="ds-sample-error"
              />
            </FormField>

            <FormField
              id="ds-sample-building"
              label="Pilih Gedung (Base UI Select)"
            >
              <Select
                value={selectedBuilding}
                onValueChange={(value) => {
                  if (value) {
                    setSelectedBuilding(value);
                  }
                }}
              >
                <SelectTrigger id="ds-sample-building">
                  <SelectValue placeholder="Pilih gedung..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gedung-a">
                    Gedung A — Administrasi
                  </SelectItem>
                  <SelectItem value="gedung-b">
                    Gedung B — Lab Komputer
                  </SelectItem>
                  <SelectItem value="gedung-e">
                    Gedung E — Kuliah Terpadu
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="ds-sample-date" label="Tanggal">
                <DatePicker
                  id="ds-sample-date"
                  value={sampleDate}
                  onChange={setSampleDate}
                />
              </FormField>
              <FormField id="ds-sample-time" label="Waktu Mulai">
                <TimePicker
                  id="ds-sample-time"
                  value={sampleTime}
                  onChange={setSampleTime}
                />
              </FormField>
            </div>

            <div className="md:col-span-2">
              <FormField id="ds-sample-notes" label="Catatan Kebutuhan">
                <Textarea
                  id="ds-sample-notes"
                  placeholder="Tuliskan perlengkapan atau kebutuhan ruangan..."
                />
              </FormField>
            </div>

            <div className="flex flex-col gap-3">
              <Text size="sm" className="font-semibold">
                Checkbox &amp; Switch (Base UI)
              </Text>
              <div className="flex items-center gap-2.5">
                <Checkbox
                  id="ds-check-rules"
                  checked={agreeRules}
                  onCheckedChange={setAgreeRules}
                />
                <Label htmlFor="ds-check-rules">
                  Menyetujui tata tertib peminjaman kampus
                </Label>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="ds-switch-notif"
                  checked={notifyEmail}
                  onCheckedChange={setNotifyEmail}
                />
                <Label htmlFor="ds-switch-notif">
                  Kirim notifikasi email status persetujuan
                </Label>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <Text size="sm" className="font-semibold">
                Radio Group (Base UI)
              </Text>
              <RadioGroup
                value={bookingScope}
                onValueChange={(value) => {
                  if (typeof value === 'string') {
                    setBookingScope(value);
                  }
                }}
              >
                <div className="flex items-center gap-2.5">
                  <RadioGroupItem id="ds-radio-kuliah" value="kuliah" />
                  <Label htmlFor="ds-radio-kuliah">Perkuliahan Pengganti</Label>
                </div>
                <div className="flex items-center gap-2.5">
                  <RadioGroupItem id="ds-radio-ukm" value="ukm" />
                  <Label htmlFor="ds-radio-ukm">Kegiatan Organisasi</Label>
                </div>
              </RadioGroup>
            </div>
          </FormSection>
        </section>

        {/* 08. Navigation */}
        <section
          aria-labelledby="ds-navigation"
          className="flex flex-col gap-4"
        >
          <Heading id="ds-navigation" as="h2" size="h5">
            08. Navigation
          </Heading>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Breadcrumb &amp; Tabs (Base UI)</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Breadcrumb>
                  <BreadcrumbList>
                    <BreadcrumbItem>
                      <Link
                        to="/"
                        className="text-ink-secondary hover:text-primary"
                      >
                        Beranda
                      </Link>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <Link
                        to="/pj/ruangan"
                        className="text-ink-secondary hover:text-primary"
                      >
                        Fasilitas
                      </Link>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>Design System</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>

                <Tabs defaultValue="jadwal">
                  <TabsList>
                    <TabsTrigger value="jadwal">Jadwal Kuliah</TabsTrigger>
                    <TabsTrigger value="pinjam">Peminjaman</TabsTrigger>
                    <TabsTrigger value="riwayat">Riwayat</TabsTrigger>
                  </TabsList>
                  <TabsContent value="jadwal">
                    <Alert tone="info">
                      Tab Jadwal Kuliah menampilkan slot mingguan aktif.
                    </Alert>
                  </TabsContent>
                  <TabsContent value="pinjam">
                    <Alert tone="success">
                      Tab Peminjaman menampilkan pengajuan ruangan terbaru.
                    </Alert>
                  </TabsContent>
                  <TabsContent value="riwayat">
                    <Alert tone="warning">
                      Tab Riwayat menampilkan arsip layanan mahasiswa.
                    </Alert>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Accordion &amp; Pagination</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Accordion defaultValue={['item-1']}>
                  <AccordionItem value="item-1">
                    <AccordionTrigger>
                      Bagaimana alur verifikasi peminjaman ruangan?
                    </AccordionTrigger>
                    <AccordionContent>
                      Pengajuan diteruskan ke Admin Sarpras untuk verifikasi
                      awal, kemudian mahasiswa mengunggah Surat Izin Kegiatan
                      (SIK).
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="item-2">
                    <AccordionTrigger>
                      Apa aturan penggunaan token warna SIPPP?
                    </AccordionTrigger>
                    <AccordionContent>
                      Seluruh komponen fitur wajib merujuk variabel CSS pada
                      tokens.css tanpa menulis nilai HEX hardcoded.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>

                <Pagination
                  currentPage={currentPage}
                  totalItems={42}
                  pageSize={10}
                  onPageChange={setCurrentPage}
                  ariaLabel="Contoh pagination showcase"
                  itemLabel="ruangan"
                />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 09. Overlays */}
        <section aria-labelledby="ds-overlays" className="flex flex-col gap-4">
          <Heading id="ds-overlays" as="h2" size="h5">
            09. Overlays
          </Heading>
          <Card>
            <CardHeader>
              <CardTitle>Base UI Overlay Primitives</CardTitle>
              <CardDescription>
                Focus management, Escape close, dan navigasi keyboard terkelola
                otomatis oleh @base-ui/react
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Dialog>
                <DialogTrigger render={<Button variant="primary" />}>
                  Buka Dialog
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Detail Ruangan B3.001</DialogTitle>
                    <DialogDescription>
                      Lab Rekayasa Perangkat Lunak dilengkapi proyektor dan 40
                      unit workstation.
                    </DialogDescription>
                  </DialogHeader>
                  <Text size="sm" tone="secondary">
                    Pastikan jadwal perkuliahan tidak bentrok sebelum mengajukan
                    peminjaman.
                  </Text>
                  <DialogFooter>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        toast.success('Informasi ruangan dikonfirmasi.')
                      }
                    >
                      Mengerti
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                trigger={
                  <Button variant="destructive">Buka Confirm Dialog</Button>
                }
                title="Batalkan Pengajuan Ruangan?"
                description="Tindakan ini akan membatalkan permohonan peminjaman ruangan yang sedang menunggu verifikasi."
                confirmLabel="Ya, Batalkan"
                cancelLabel="Kembali"
                tone="destructive"
                onConfirm={() => {
                  setConfirmOpen(false);
                  toast.warning('Pengajuan contoh dibatalkan.');
                }}
              />

              <Sheet>
                <SheetTrigger render={<Button variant="outline" />}>
                  Buka Sheet Drawer
                </SheetTrigger>
                <SheetContent side="right">
                  <SheetHeader>
                    <SheetTitle>Panel Detail Peminjaman</SheetTitle>
                    <SheetDescription>
                      Drawer samping untuk ringkasan tanpa berpindah halaman.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="flex flex-col gap-3 py-2">
                    <StatusBadge status="pending" />
                    <Text size="sm" tone="secondary">
                      Pemohon: Himpunan Mahasiswa RPL
                    </Text>
                    <Code>REF-2026-0142</Code>
                  </div>
                  <SheetFooter>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => toast.info('Detail drawer diperiksa.')}
                    >
                      Tandai Selesai
                    </Button>
                  </SheetFooter>
                </SheetContent>
              </Sheet>

              <Popover>
                <PopoverTrigger render={<Button variant="secondary" />}>
                  Buka Popover
                </PopoverTrigger>
                <PopoverContent>
                  <PopoverTitle>Jam Operasional Kampus</PopoverTitle>
                  <PopoverDescription>
                    Peminjaman ruangan reguler tersedia pukul 07:00 – 18:00 WIB
                    pada hari Senin s.d. Jumat.
                  </PopoverDescription>
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline">
                      Menu Aksi
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </Button>
                  }
                />
                <DropdownMenuContent>
                  <DropdownMenuLabel>Aksi Ruangan</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => toast.info('Membuka detail fasilitas...')}
                  >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                    Lihat Detail
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toast.success('Jadwal ruangan disalin.')}
                  >
                    Salin Kode Ruangan
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => toast.error('Aksi hapus dibatalkan.')}
                  >
                    Hapus Pengajuan
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" />}>
                  Arahkan untuk Tooltip
                </TooltipTrigger>
                <TooltipContent>
                  Tooltip Base UI aktif dengan fokus &amp; hover.
                </TooltipContent>
              </Tooltip>
            </CardContent>
          </Card>
        </section>

        {/* 10. Data Display */}
        <section
          aria-labelledby="ds-data-display"
          className="flex flex-col gap-4"
        >
          <Heading id="ds-data-display" as="h2" size="h5">
            10. Data Display
          </Heading>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Badges, StatusBadge &amp; Avatar</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="primary">Primary</Badge>
                  <Badge tone="secondary">Secondary</Badge>
                  <Badge tone="accent">Accent</Badge>
                  <Badge tone="success">Success</Badge>
                  <Badge tone="danger">Danger</Badge>
                  <Badge tone="teal">Online</Badge>
                  <Badge tone="outline">Outline</Badge>
                </div>

                <Separator />

                <div className="flex flex-wrap gap-2">
                  <StatusBadge status="approved" />
                  <StatusBadge status="pending" />
                  <StatusBadge status="rejected" />
                  <StatusBadge status="scheduled" />
                  <StatusBadge status="active" />
                  <StatusBadge status="info" />
                </div>

                <Separator />

                <div className="flex flex-wrap items-center gap-4">
                  <Avatar size="sm">
                    <AvatarFallback>AD</AvatarFallback>
                  </Avatar>
                  <Avatar size="md">
                    <AvatarFallback>PJ</AvatarFallback>
                  </Avatar>
                  <Avatar size="lg">
                    <AvatarFallback>HM</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-44">
                    <Progress
                      value={72}
                      label="Keterisian Slot Ruangan"
                      showValue
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Filter Toolbar</CardTitle>
                <CardDescription>
                  Komponen shared untuk menyaring data daftar &amp; tabel
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FilterToolbar
                  activeCount={2}
                  onReset={() => toast.info('Filter direset')}
                >
                  <Badge tone="primary">Gedung B</Badge>
                  <Badge tone="secondary">Kapasitas ≥ 30</Badge>
                </FilterToolbar>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>DataTable (TanStack Table v9)</CardTitle>
              <CardDescription>
                Mendukung pencarian global, sorting kolom, dan pagination
                otomatis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                data={SAMPLE_ROOMS}
                columns={SAMPLE_ROOM_COLUMNS}
                pageSize={4}
                searchPlaceholder="Cari kode atau nama ruangan..."
              />
            </CardContent>
          </Card>
        </section>

        {/* 11. Feedback */}
        <section aria-labelledby="ds-feedback" className="flex flex-col gap-4">
          <Heading id="ds-feedback" as="h2" size="h5">
            11. Feedback
          </Heading>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Alert variant="default" className="md:col-span-2">
              <Info aria-hidden="true" />
              <AlertTitle>Catatan Sistem (Default)</AlertTitle>
              <AlertDescription>
                Komponen Alert shadcn/ui mengikuti token permukaan netral saat
                menggunakan variant=&quot;default&quot;.
              </AlertDescription>
            </Alert>
            <Alert tone="info">
              <Info aria-hidden="true" />
              <AlertTitle>Informasi Jadwal</AlertTitle>
              <AlertDescription>
                Gunakan token CSS dari tokens.css agar tampilan antar-modul
                tetap konsisten.
              </AlertDescription>
            </Alert>
            <Alert tone="success">
              <CheckCircle2 aria-hidden="true" />
              <AlertTitle>Pengajuan Disetujui</AlertTitle>
              <AlertDescription>
                Surat izin ruangan telah terverifikasi oleh admin sarpras.
              </AlertDescription>
            </Alert>
            <Alert tone="warning">
              <AlertTriangle aria-hidden="true" />
              <AlertTitle>Menunggu Verifikasi</AlertTitle>
              <AlertDescription>
                Permohonan perubahan jadwal sedang menunggu persetujuan.
              </AlertDescription>
            </Alert>
            <Alert tone="danger">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>Konflik Ruangan</AlertTitle>
              <AlertDescription>
                Ruangan sudah terisi oleh kelas lain pada slot jam tersebut.
              </AlertDescription>
            </Alert>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Toast Notifications (Sonner)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <Button
                size="sm"
                variant="primary"
                onClick={() => toast.success('Data jadwal berhasil disimpan.')}
              >
                Toast Success
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => toast.info('Ruangan tersedia untuk dipinjam.')}
              >
                Toast Info
              </Button>
              <Button
                size="sm"
                variant="accent"
                onClick={() => toast.warning('Menunggu persetujuan admin.')}
              >
                Toast Warning
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => toast.error('Gagal menyimpan pengajuan.')}
              >
                Toast Error
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-3">
              <LoadingState variant="skeleton" rows={3} />
              <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
                <Skeleton className="size-10 rounded-[var(--radius-pill)]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            </div>
            <EmptyState
              title="Belum ada peminjaman"
              description="Pengajuan peminjaman ruangan yang Anda buat akan tampil di sini."
              action={
                <Button size="sm" variant="primary">
                  Ajukan Ruangan
                </Button>
              }
            />
            <ErrorState
              title="Koneksi API Terputus"
              description="Data fasilitas tidak dapat dimuat saat ini."
              onRetry={() => toast.info('Mengulangi permintaan data...')}
            />
          </div>
        </section>

        {/* 12. Specialized Components */}
        <section
          aria-labelledby="ds-specialized"
          className="flex flex-col gap-4"
        >
          <Heading id="ds-specialized" as="h2" size="h5">
            12. Specialized Components
          </Heading>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SPECIALIZED_COMPONENTS.map((comp) => (
              <Card
                key={comp.name}
                className="flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="inline-flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-primary-soft text-primary">
                    <comp.icon className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <CardTitle>{comp.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {comp.desc}
                    </CardDescription>
                  </div>
                </div>
                <Link to={comp.route}>
                  <Button variant="outline" size="sm" fullWidth>
                    Lihat Modul
                  </Button>
                </Link>
              </Card>
            ))}
          </div>

          <Alert tone="info" className="mt-2">
            <div className="flex items-center gap-2 font-heading font-bold text-primary">
              <Sparkles className="size-4" aria-hidden="true" />
              <span>SIPPP UI Design System v2.0 Policy</span>
            </div>
            <AlertDescription className="mt-1">
              Build with shadcn. Power with Base UI. Style with SIPPP Design
              Tokens.
            </AlertDescription>
          </Alert>
        </section>
      </div>
    </TooltipProvider>
  );
}
