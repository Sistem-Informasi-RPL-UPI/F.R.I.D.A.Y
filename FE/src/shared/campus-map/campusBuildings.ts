import type { DayName, Ruangan } from '../jadwal';

/**
 * Konfigurasi master gedung, lantai, denah lantai, dan fallback lokal ruangan
 * peminjaman untuk UPI Kampus Cibiru.
 *
 * Sumber data utama saat terhubung ke backend adalah:
 * - `BE/database/seeders/CampusFacilitiesSeeder.php`
 * - `GET /api/v1/facilities/rooms?bookable_only=1`
 * Data lokal di file ini digunakan sebagai fallback mode offline/standalone
 * serta konfigurasi tata letak visual peta kampus & denah SVG per lantai.
 */

export type BookableBuildingId = 'A' | 'B' | 'E' | 'F';

export type RoomCategory =
  'Ruang Kelas' | 'Laboratorium' | 'Studio & Media' | 'Aula & Rapat';

export interface FloorConfig {
  floorNumber: number;
  label: string;
  subtitle: string;
  areaTag: string;
}

export interface BuildingConfig {
  id: BookableBuildingId;
  code: string;
  shortLabel: string;
  name: string;
  tagline: string;
  zoneLabel: string;
  description: string;
  floors: readonly FloorConfig[];
  highlights: readonly string[];
}

export interface BookableRoom {
  id: string;
  backendRoomId?: number;
  code: string;
  shortCode?: string;
  roomNumber?: number;
  name: string;
  buildingId: BookableBuildingId;
  floor: number;
  category: RoomCategory;
  capacity: number;
  facilities: readonly string[];
  jadwalRoomId?: number;
  isSchedulable?: boolean;
  learningOnly?: boolean;
  /** Khusus untuk kegiatan UKM / ORMAWA (tidak dapat dipilih di portal PJ Mata Kuliah) */
  organizationOnly?: boolean;
  /** Catatan khusus peminjaman (mis. wajib konfirmasi penjaga / izin penanggung jawab) */
  bookingNote?: string;
  /** Jika true, memunculkan pop-up pengingat hubungi penanggung jawab ruangan saat dipilih di denah */
  requiresContactPopup?: boolean;
}

export interface FloorPlanUtilitySlot {
  id: string;
  roomNumber?: number;
  label: string;
  code?: string;
  position: 'wing-left-bottom';
  note: string;
}

export interface SingleWingFloorPlanLayout {
  kind: 'single-wing';
  buildingId: BookableBuildingId;
  floorNumber: number;
  hasToilet: boolean;
  hasStairs: boolean;
  /** Diurutkan dari kiri ke kanan pada sayap kiri (mis. slot 4, slot 3) */
  leftWingRoomCodes: readonly string[];
  /** Diurutkan dari kiri ke kanan pada sayap kanan (mis. slot 2, slot 1) */
  rightWingRoomCodes: readonly string[];
  /** Ruangan utilitas non-peminjaman opsional (mis. Ruang Gudang pada Lt. 2) */
  utilityRoom?: FloorPlanUtilitySlot;
}

export type CourtyardSlot =
  | {
      kind: 'room';
      roomCode: string;
      flex: number;
      hasFoldingWallLeft?: boolean;
      hasFoldingWallRight?: boolean;
      subZones?: readonly string[];
    }
  | {
      kind: 'non-bookable';
      id: string;
      roomNumber?: number;
      label: string;
      code?: string;
      note: string;
      flex: number;
    }
  | {
      kind: 'entrance';
      roomNumber?: number;
      label: string;
      flex: number;
    }
  | {
      kind: 'corridor';
      label?: string;
      flex: number;
    };

export interface CourtyardFloorPlanLayout {
  kind: 'courtyard';
  buildingId: BookableBuildingId;
  floorNumber: number;
  centerLabel: string;
  centerSublabel?: string;
  centerRoomCode?: string;
  /** 2 slot baris atas kiri (kiri -> tengah-kiri) */
  topLeftSlots: readonly CourtyardSlot[];
  /** 1 slot lebar baris atas kanan */
  topRightSlot: CourtyardSlot;
  /** Slot baris bawah dari kiri ke kanan */
  bottomSlots: readonly CourtyardSlot[];
}

export type GedungASlot =
  | {
      kind: 'room';
      roomCode: string;
      /** Fallback kode pendek bila data API masih menggunakan kode jadwal lama */
      fallbackCode?: string;
      x: number;
      y: number;
      width: number;
      height: number;
      doorEdge?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
      isArch?: boolean;
    }
  | {
      kind: 'non-bookable';
      id: string;
      label: string;
      code?: string;
      note: string;
      x: number;
      y: number;
      width: number;
      height: number;
      doorEdge?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
      compact?: boolean;
    }
  | {
      kind: 'stairs';
      id: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      kind: 'toilet';
      id: string;
      label?: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      kind: 'corridor';
      id: string;
      label?: string;
      x: number;
      y: number;
      width: number;
      height: number;
    };

export interface GedungAFloorPlanLayout {
  kind: 'gedung-a';
  buildingId: BookableBuildingId;
  floorNumber: number;
  svgHeight: number;
  /** True jika seluruh lantai berstatus Not Available / Non-Peminjaman */
  isFloorUnavailable?: boolean;
  unavailableBanner?: {
    title: string;
    subtitle: string;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  slots: readonly GedungASlot[];
}

export type FloorPlanLayout =
  SingleWingFloorPlanLayout | CourtyardFloorPlanLayout | GedungAFloorPlanLayout;

export const BOOKABLE_BUILDINGS: readonly BuildingConfig[] = [
  {
    id: 'A',
    code: 'GD-A',
    shortLabel: 'A',
    name: 'Gedung A',
    tagline: 'Administrasi, Media & Studio Kreatif',
    zoneLabel: 'Sisi Timur • Dekat Pintu Masuk Kampus',
    description:
      'Gedung utama di sisi timur dekat gerbang masuk kampus dengan Auditorium Bumi Siliwangi, Ruang CawaLoka, Lab PGPAUD, Ruang Center Publikasi Jurnal, laboratorium multimedia, studio foto, dan ruang rekaman.',
    highlights: [
      'Auditorium (UKM/ORMAWA)',
      'CawaLoka & Lab Media',
      'Lt. 1 Non-Peminjaman',
    ],
    floors: [
      {
        floorNumber: 1,
        label: 'Lantai 1',
        subtitle: 'Tidak Tersedia (Area Non-Peminjaman)',
        areaTag: 'Non-Peminjaman • 0 Ruang Tersedia',
      },
      {
        floorNumber: 2,
        label: 'Lantai 2',
        subtitle:
          'Ruang Center Publikasi Jurnal, CawaLoka & Lab PGPAUD (Konfirmasi Penjaga)',
        areaTag: '3 Ruang Aktif • Wajib Konfirmasi Penjaga',
      },
      {
        floorNumber: 3,
        label: 'Lantai 3',
        subtitle:
          'Auditorium Bumi Siliwangi (UKM/ORMAWA), Lab Media, Studio Foto & Recording',
        areaTag: '6 Ruang Aktif • Izin Penanggung Jawab',
      },
    ],
  },
  {
    id: 'B',
    code: 'GD-B',
    shortLabel: 'B',
    name: 'Gedung B',
    tagline: 'Pusat Perkuliahan, Laboratorium & Smartclass Kampus',
    zoneLabel: 'Sisi Selatan • Sebelah Lapangan Olahraga',
    description:
      'Gedung perkuliahan utama 5 lantai dengan 25 ruang aktif meliputi ruang perkuliahan, Labkom Bahasa & Pendidikan, Lab RPL, Lab TEKKOM, Smartclass, Lab Audio Visual, serta Microteaching.',
    highlights: ['25 Ruang Aktif', 'Smartclass & Lab', '5 Lantai'],
    floors: [
      {
        floorNumber: 1,
        label: 'Lantai 1',
        subtitle: 'Lobby Gedung B (Khusus UKM/ORMAWA) • Ruang Dosen & Kaprodi',
        areaTag: '1 Area UKM/ORMAWA (Lobby) • Pintu Masuk',
      },
      {
        floorNumber: 2,
        label: 'Lantai 2',
        subtitle: 'Perkuliahan, Labkom Bahasa & Microteaching (Lab RPL Non-Peminjaman)',
        areaTag: '4 Ruang Aktif • 3 Area Non-Peminjaman',
      },
      {
        floorNumber: 3,
        label: 'Lantai 3',
        subtitle: 'Smartclass, Lab TEKKOM, Labkom Pendidikan & Audio Visual',
        areaTag: '7 Ruang Aktif • Lift, Toilet & Tangga',
      },
      {
        floorNumber: 4,
        label: 'Lantai 4',
        subtitle: 'Ruang Perkuliahan & Perpustakaan',
        areaTag: '5 Ruang Aktif • Perpustakaan',
      },
      {
        floorNumber: 5,
        label: 'Lantai 5',
        subtitle: 'Ruang Perkuliahan Utama Lantai 5',
        areaTag: '8 Ruang Perkuliahan • Partisi Lipat',
      },
    ],
  },
  {
    id: 'E',
    code: 'GD-E',
    shortLabel: 'E',
    name: 'Gedung E',
    tagline: 'Laboratorium RPL, TEKKOM, Robotika, PGSD, Aula & Ruang Kuliah',
    zoneLabel: 'Sisi Utara • Kompleks Akademik Atas',
    description:
      'Gedung akademik di sisi utara dengan 3 lantai yang menaungi Aula Pertemuan, Lab Robotika, Lab TEKKOM, Lab Komputer & IMAC RPL, Lab PGSD, Ruang TIK, dan ruang perkuliahan.',
    highlights: [
      '12 Ruang Aktif',
      'Lab RPL, IMAC & Robotika',
      'Aula Pertemuan',
      '3 Lantai',
    ],
    floors: [
      {
        floorNumber: 1,
        label: 'Lantai 1',
        subtitle:
          'Lab Robotika, Lab TEKKOM, Aula Pertemuan & Ruang Perkuliahan',
        areaTag: '4 Ruang • Toilet & Tangga',
      },
      {
        floorNumber: 2,
        label: 'Lantai 2',
        subtitle: 'Lab Komputer RPL, Lab IMAC RPL, Ruang TIK & Lab PGSD',
        areaTag: '4 Ruang • Toilet & Tangga',
      },
      {
        floorNumber: 3,
        label: 'Lantai 3',
        subtitle: 'Ruang Perkuliahan Gedung E',
        areaTag: '4 Ruang • Akses Tangga',
      },
    ],
  },
  {
    id: 'F',
    code: 'GD-F',
    shortLabel: 'F',
    name: 'Gedung F',
    tagline: 'Laboratorium IPA, Counseling Room & Labkom SmartClass',
    zoneLabel: 'Sisi Utara • Dekat Kompleks Gedung E',
    description:
      'Gedung 1 lantai yang menaungi Laboratorium IPA, Counseling Room, dan Labkom SmartClass (perlu konfirmasi ke penanggung jawab ruangan), serta area Probumsil, KSR, dan Poliklinik (non-peminjaman).',
    highlights: [
      'Lab IPA & SmartClass',
      'Counseling Room',
      '1 Lantai',
    ],
    floors: [
      {
        floorNumber: 1,
        label: 'Lantai 1',
        subtitle:
          'Laboratorium IPA, Counseling Room & Labkom SmartClass (Hubungi Penanggung Jawab)',
        areaTag: '3 Ruang Aktif • 3 Area Non-Peminjaman',
      },
    ],
  },
] as const;

const CUSTOM_BUILDING_ROOMS: Partial<
  Record<BookableBuildingId, readonly BookableRoom[]>
> = {
  A: [
    // Lantai 1: Seluruh area berstatus Not Available / Non-Peminjaman (0 ruangan bookable)

    // Lantai 2: Hanya 3 ruang yang dapat dipinjam, wajib konfirmasi ke penjaga ruangan
    {
      id: 'room-a2-jurnal',
      code: '20.1A.02.JURNAL',
      shortCode: 'A2.JURNAL',
      roomNumber: 1,
      name: 'Ruang Center Publikasi Jurnal',
      buildingId: 'A',
      floor: 2,
      category: 'Aula & Rapat',
      capacity: 24,
      facilities: ['Meja Rapat', 'Proyektor', 'AC', 'Wi-Fi Kampus'],
      bookingNote: 'Wajib konfirmasi ke penjaga ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a2-cawaloka',
      code: '20.1A.02.CAWALOKA',
      shortCode: 'CawaLoka',
      roomNumber: 2,
      name: 'Ruang CawaLoka',
      buildingId: 'A',
      floor: 2,
      category: 'Aula & Rapat',
      capacity: 30,
      facilities: ['Meja Diskusi', 'Proyektor', 'AC', 'Wi-Fi Kampus'],
      bookingNote: 'Wajib konfirmasi ke penjaga ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a2-lab-pgpaud',
      code: '20.1A.02.007',
      shortCode: 'A2.007',
      roomNumber: 3,
      name: 'Ruang Lab PGPAUD',
      buildingId: 'A',
      floor: 2,
      category: 'Laboratorium',
      capacity: 32,
      facilities: ['Media Pembelajaran PAUD', 'Proyektor', 'Whiteboard', 'AC'],
      bookingNote: 'Wajib konfirmasi ke penjaga ruangan',
      requiresContactPopup: true,
    },

    // Lantai 3: Auditorium khusus UKM/ORMAWA; ruang lainnya wajib izin penanggung jawab
    {
      id: 'room-a3-auditorium',
      code: '20.1A.03.AUDIT',
      shortCode: 'Auditorium A3',
      roomNumber: 1,
      name: 'Ruang Auditorium Bumi Siliwangi',
      buildingId: 'A',
      floor: 3,
      category: 'Aula & Rapat',
      capacity: 250,
      facilities: ['Panggung Utama', 'Sound System', 'Proyektor Besar', 'AC'],
      organizationOnly: true,
      bookingNote: 'Khusus untuk kegiatan UKM / ORMAWA',
    },
    {
      id: 'room-a3-labkom-game',
      code: '20.1A.03.011',
      shortCode: 'A3.012',
      roomNumber: 2,
      name: 'LabKom Game & Inovasi',
      buildingId: 'A',
      floor: 3,
      category: 'Studio & Media',
      capacity: 28,
      facilities: [
        'PC Pengembangan Game',
        'Perangkat Media Digital',
        'AC',
        'Wi-Fi',
      ],
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a3-photo-studio',
      code: '20.1A.03.010',
      shortCode: 'A3.011',
      roomNumber: 3,
      name: 'Photography Studio',
      buildingId: 'A',
      floor: 3,
      category: 'Studio & Media',
      capacity: 28,
      facilities: [
        'Lighting Studio',
        'Backdrop Foto',
        'Perangkat Produksi Media',
        'AC',
      ],
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a3-recording',
      code: 'A3.010',
      shortCode: 'A3.010',
      roomNumber: 4,
      name: 'Recording Room',
      buildingId: 'A',
      floor: 3,
      category: 'Studio & Media',
      capacity: 20,
      facilities: [
        'Perangkat Rekaman Audio',
        'Peredam Akustik',
        'AC',
        'Wi-Fi',
      ],
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a3-a2',
      code: '20.1A.03.A2',
      shortCode: 'Ruang A2',
      roomNumber: 5,
      name: 'Ruang A2',
      buildingId: 'A',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 36,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-a3-labkom-multimedia',
      code: '20.1A.03.005',
      shortCode: 'A3.006',
      roomNumber: 6,
      name: 'LabKom Multimedia',
      buildingId: 'A',
      floor: 3,
      category: 'Laboratorium',
      capacity: 36,
      facilities: ['PC Praktikum', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
  ],
  B: [
    // Lantai 1: Lobby Gedung B khusus kegiatan UKM / ORMAWA; ruang dosen & kaprodi non-peminjaman
    {
      id: 'room-b1-lobby',
      code: 'B.01.LOBBY',
      shortCode: 'Lobby B',
      name: 'Lobby Gedung B',
      buildingId: 'B',
      floor: 1,
      category: 'Aula & Rapat',
      capacity: 100,
      facilities: ['Area Terbuka / Lobby', 'Akses Listrik', 'Wi-Fi Kampus'],
      organizationOnly: true,
      bookingNote: 'Khusus untuk kegiatan UKM / ORMAWA',
    },

    // Lantai 2 (4 ruang aktif; B.02.005 Lab RPL & Ruang Kaprodi/Dosen Magister PGSD berstatus non-peminjaman)
    {
      id: 'room-b2-b-02-002',
      code: 'B.02.002',
      shortCode: 'B2.002',
      roomNumber: 3,
      name: 'Ruang Perkuliahan (Labkom Bahasa)',
      buildingId: 'B',
      floor: 2,
      category: 'Laboratorium',
      capacity: 36,
      facilities: ['PC Praktikum Bahasa', 'Headset & Audio', 'Proyektor', 'AC'],
      jadwalRoomId: 1,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-b2-b-02-006',
      code: 'B.02.006',
      shortCode: 'B2.006',
      roomNumber: 5,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 2,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 2,
    },
    {
      id: 'room-b2-b-02-007',
      code: 'B.02.007',
      shortCode: 'B2.007',
      roomNumber: 6,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 2,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 3,
    },
    {
      id: 'room-b2-b-02-009',
      code: 'B.02.009',
      roomNumber: 7,
      name: 'Microteaching (Ruang OP, Microteaching & Observer)',
      buildingId: 'B',
      floor: 2,
      category: 'Studio & Media',
      capacity: 30,
      learningOnly: true,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Perangkat Microteaching',
        'Ruang OP & Observer',
        'Proyektor',
        'AC',
      ],
    },

    // Lantai 3 (7 ruang aktif)
    {
      id: 'room-b3-b-03-000',
      code: 'B.03.000',
      roomNumber: 1,
      name: 'Ruang Laboratorium (Lab TEKKOM)',
      buildingId: 'B',
      floor: 3,
      category: 'Laboratorium',
      capacity: 32,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Meja Praktikum Hardware',
        'Perangkat Jaringan',
        'Proyektor',
        'AC',
      ],
    },
    {
      id: 'room-b3-b-03-001',
      code: 'B.03.001',
      shortCode: 'B3.001',
      roomNumber: 2,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 4,
    },
    {
      id: 'room-b3-b-03-002',
      code: 'B.03.002',
      shortCode: 'B3.002',
      roomNumber: 3,
      name: 'Ruang Perkuliahan (Smartclass)',
      buildingId: 'B',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: [
        'Smartboard Interaktif',
        'Kursi Kuliah',
        'Proyektor',
        'AC',
        'Wi-Fi Kampus',
      ],
      jadwalRoomId: 5,
    },
    {
      id: 'room-b3-b-03-005',
      code: 'B.03.005',
      roomNumber: 4,
      name: 'Ruang Media Digital (Audio Visual)',
      buildingId: 'B',
      floor: 3,
      category: 'Studio & Media',
      capacity: 30,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Perangkat Audio Visual',
        'Peredam Akustik',
        'Proyektor',
        'AC',
      ],
    },
    {
      id: 'room-b3-b-03-006',
      code: 'B.03.006',
      shortCode: 'B3.006',
      roomNumber: 5,
      name: 'Ruang Perkuliahan (Labkom Pendidikan)',
      buildingId: 'B',
      floor: 3,
      category: 'Laboratorium',
      capacity: 36,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: ['PC Praktikum', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
      jadwalRoomId: 6,
    },
    {
      id: 'room-b3-b-03-007',
      code: 'B.03.007',
      shortCode: 'B3.007',
      roomNumber: 6,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 7,
    },
    {
      id: 'room-b3-b-03-009',
      code: 'B.03.009',
      roomNumber: 7,
      name: 'Lab Microteaching (Ruang OP, Microteaching & Observer)',
      buildingId: 'B',
      floor: 3,
      category: 'Studio & Media',
      capacity: 30,
      learningOnly: true,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Perangkat Microteaching',
        'Ruang OP & Observer',
        'Proyektor',
        'AC',
      ],
    },

    // Lantai 4 (5 ruang aktif; Ruang Perpustakaan B.04.007 berstatus non-peminjaman di denah)
    {
      id: 'room-b4-b-04-000',
      code: 'B.04.000',
      roomNumber: 1,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 4,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
    },
    {
      id: 'room-b4-b-04-001',
      code: 'B.04.001',
      shortCode: 'B4.001',
      roomNumber: 2,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 4,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 8,
    },
    {
      id: 'room-b4-b-04-002',
      code: 'B.04.002',
      shortCode: 'B4.002',
      roomNumber: 3,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 4,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 9,
    },
    {
      id: 'room-b4-b-04-005',
      code: 'B.04.005',
      roomNumber: 4,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 4,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
    },
    {
      id: 'room-b4-b-04-006',
      code: 'B.04.006',
      shortCode: 'B4.006',
      roomNumber: 5,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 4,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 10,
    },

    // Lantai 5 (8 ruang perkuliahan aktif)
    {
      id: 'room-b5-b-05-000',
      code: 'B.05.000',
      shortCode: 'B5.000',
      roomNumber: 1,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 11,
    },
    {
      id: 'room-b5-b-05-001',
      code: 'B.05.001',
      shortCode: 'B5.001',
      roomNumber: 2,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 12,
    },
    {
      id: 'room-b5-b-05-002',
      code: 'B.05.002',
      shortCode: 'B5.002',
      roomNumber: 3,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 13,
    },
    {
      id: 'room-b5-b-05-005',
      code: 'B.05.005',
      shortCode: 'B5.005',
      roomNumber: 4,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 14,
    },
    {
      id: 'room-b5-b-05-006',
      code: 'B.05.006',
      shortCode: 'B5.006',
      roomNumber: 5,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 15,
    },
    {
      id: 'room-b5-b-05-007',
      code: 'B.05.007',
      shortCode: 'B5.007',
      roomNumber: 6,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 16,
    },
    {
      id: 'room-b5-b-05-008',
      code: 'B.05.008',
      shortCode: 'B5.008',
      roomNumber: 7,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 17,
    },
    {
      id: 'room-b5-b-05-009',
      code: 'B.05.009',
      shortCode: 'B5.009',
      roomNumber: 8,
      name: 'Ruang Perkuliahan',
      buildingId: 'B',
      floor: 5,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: [
        'Kursi Kuliah',
        'Proyektor',
        'Whiteboard',
        'AC',
        'Partisi Lipat',
      ],
      jadwalRoomId: 18,
    },
  ],
  E: [
    // Lantai 1 (4 ruang aktif)
    {
      id: 'room-e1-cbr-1-420-10-01-079',
      code: 'CBR 1.420.10.01.079',
      roomNumber: 1,
      name: 'Ruang Perkuliahan 1-1.4',
      buildingId: 'E',
      floor: 1,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
    },
    {
      id: 'room-e1-20-4e-01-000',
      code: '20.4E.01.000',
      roomNumber: 2,
      name: 'Ruang Aula Pertemuan',
      buildingId: 'E',
      floor: 1,
      category: 'Aula & Rapat',
      capacity: 80,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Sound System',
        'Proyektor',
        'Kursi Aula',
        'AC',
        'Wi-Fi Kampus',
      ],
    },
    {
      id: 'room-e1-20-4e-01-003',
      code: '20.4E.01.003',
      roomNumber: 3,
      name: 'Ruang Lab TEKKOM',
      buildingId: 'E',
      floor: 1,
      category: 'Laboratorium',
      capacity: 32,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Meja Praktikum Hardware',
        'Perangkat Jaringan',
        'Proyektor',
        'AC',
      ],
    },
    {
      id: 'room-e1-20-4e-01-004',
      code: '20.4E.01.004',
      shortCode: 'E1.004',
      roomNumber: 4,
      name: 'Ruang Lab Robotika',
      buildingId: 'E',
      floor: 1,
      category: 'Laboratorium',
      capacity: 32,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'Meja Praktikum Robotika',
        'Kit Mikrokontroler',
        'Proyektor',
        'AC',
      ],
      jadwalRoomId: 27,
    },

    // Lantai 2 (4 ruang aktif; Ruang Gudang 20.4E.02.007 berstatus non-peminjaman di denah)
    {
      id: 'room-e2-20-4e-02-001',
      code: '20.4E.02.001',
      shortCode: 'E2.001',
      roomNumber: 1,
      name: 'Ruang Lab PGSD',
      buildingId: 'E',
      floor: 2,
      category: 'Laboratorium',
      capacity: 36,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: ['PC Praktikum', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
      jadwalRoomId: 25,
    },
    {
      id: 'room-e2-20-4e-02-002',
      code: '20.4E.02.002',
      roomNumber: 2,
      name: 'Ruang Teknologi Informasi & Komunikasi',
      buildingId: 'E',
      floor: 2,
      category: 'Laboratorium',
      capacity: 36,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: ['Perangkat TIK', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
    },
    {
      id: 'room-e2-20-4e-02-005',
      code: '20.4E.02.005',
      shortCode: 'E2.005',
      roomNumber: 3,
      name: 'Ruang Lab IMAC RPL',
      buildingId: 'E',
      floor: 2,
      category: 'Laboratorium',
      capacity: 30,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: ['Unit iMac', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
      jadwalRoomId: 24,
    },
    {
      id: 'room-e2-20-4e-02-006',
      code: '20.4E.02.006',
      roomNumber: 4,
      name: 'Ruang Lab Komputer RPL',
      buildingId: 'E',
      floor: 2,
      category: 'Laboratorium',
      capacity: 36,
      bookingNote: 'Wajib izin ke penanggung jawab ruangan',
      requiresContactPopup: true,
      facilities: [
        'PC Praktikum RPL',
        'Proyektor',
        'AC',
        'Jaringan LAN & Wi-Fi',
      ],
    },

    // Lantai 3 (4 ruang perkuliahan)
    {
      id: 'room-e3-20-4e-03-000',
      code: '20.4E.03.000',
      shortCode: 'E3.000',
      roomNumber: 1,
      name: 'Ruang Perkuliahan',
      buildingId: 'E',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 19,
    },
    {
      id: 'room-e3-20-4e-03-001',
      code: '20.4E.03.001',
      shortCode: 'E3.001',
      roomNumber: 2,
      name: 'Ruang Perkuliahan',
      buildingId: 'E',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 20,
    },
    {
      id: 'room-e3-20-4e-03-002',
      code: '20.4E.03.002',
      shortCode: 'E3.002',
      roomNumber: 3,
      name: 'Ruang Perkuliahan',
      buildingId: 'E',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 21,
    },
    {
      id: 'room-e3-20-4e-03-003',
      code: '20.4E.03.003',
      shortCode: 'E3.003',
      roomNumber: 4,
      name: 'Ruang Perkuliahan',
      buildingId: 'E',
      floor: 3,
      category: 'Ruang Kelas',
      capacity: 40,
      facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
      jadwalRoomId: 22,
    },
  ],
  F: [
    // Lantai 1: 3 ruang aktif (Probumsil, KSR, dan Poliklinik berstatus Not Available)
    {
      id: 'room-f1-20-4f-01-003',
      code: '20.4F.01.003',
      shortCode: 'F1.003',
      roomNumber: 1,
      name: 'Laboratorium IPA',
      buildingId: 'F',
      floor: 1,
      category: 'Laboratorium',
      capacity: 32,
      facilities: ['Meja Praktikum IPA', 'Alat Peraga Sains', 'Proyektor', 'AC'],
      bookingNote: 'Silahkan hubungi penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-f1-20-4f-01-002',
      code: '20.4F.01.002',
      shortCode: 'F1.002',
      roomNumber: 2,
      name: 'Counseling Room',
      buildingId: 'F',
      floor: 1,
      category: 'Aula & Rapat',
      capacity: 12,
      facilities: ['Sofa Konseling', 'Meja Diskusi', 'AC', 'Privasi Ruang'],
      bookingNote: 'Silahkan hubungi penanggung jawab ruangan',
      requiresContactPopup: true,
    },
    {
      id: 'room-f1-20-4f-01-001',
      code: '20.4F.01.001',
      shortCode: 'F1.001',
      roomNumber: 3,
      name: 'Labkom SmartClass',
      buildingId: 'F',
      floor: 1,
      category: 'Laboratorium',
      capacity: 36,
      facilities: [
        'PC Praktikum',
        'Smartboard Interaktif',
        'Proyektor',
        'AC',
        'Jaringan LAN & Wi-Fi',
      ],
      bookingNote: 'Silahkan hubungi penanggung jawab ruangan',
      requiresContactPopup: true,
    },
  ],
};

export const FLOOR_PLANS: readonly FloorPlanLayout[] = [
  // Gedung A — Denah 3 Lantai (Lantai 1 Not Available, Lantai 2 & 3 sesuai blueprint)
  {
    kind: 'gedung-a',
    buildingId: 'A',
    floorNumber: 1,
    svgHeight: 430,
    isFloorUnavailable: true,
    unavailableBanner: {
      title: 'NON-PEMINJAMAN',
      subtitle: 'Lantai 1 Gedung A tidak tersedia untuk peminjaman',
      x: 280,
      y: 186,
      width: 400,
      height: 58,
    },
    slots: [
      // Baris Atas (semua non-bookable + 2 tangga)
      {
        kind: 'non-bookable',
        id: 'a-l1-top-far-left',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 24,
        y: 66,
        width: 68,
        height: 112,
        compact: true,
      },
      {
        kind: 'stairs',
        id: 'a-l1-stairs-left',
        x: 96,
        y: 66,
        width: 54,
        height: 112,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-top-left-1',
        label: 'Ruang Administrasi',
        note: 'Non-peminjaman',
        x: 154,
        y: 66,
        width: 120,
        height: 112,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-top-left-2',
        label: 'Area Layanan',
        note: 'Non-peminjaman',
        x: 278,
        y: 66,
        width: 120,
        height: 112,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-lobby-entrance',
        label: 'Pintu Masuk & Lobby Lt. 1',
        note: 'Non-peminjaman',
        x: 402,
        y: 26,
        width: 156,
        height: 152,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-top-right-1',
        label: 'Area Layanan',
        note: 'Non-peminjaman',
        x: 562,
        y: 66,
        width: 120,
        height: 112,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-top-right-2',
        label: 'Ruang Administrasi',
        note: 'Non-peminjaman',
        x: 686,
        y: 66,
        width: 120,
        height: 112,
      },
      {
        kind: 'stairs',
        id: 'a-l1-stairs-right',
        x: 810,
        y: 66,
        width: 54,
        height: 112,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-top-far-right',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 868,
        y: 66,
        width: 68,
        height: 112,
        compact: true,
      },
      // Koridor Tengah
      {
        kind: 'corridor',
        id: 'a-l1-corridor',
        x: 24,
        y: 186,
        width: 912,
        height: 58,
      },
      // Baris Bawah (semua non-bookable)
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-left-1',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 24,
        y: 252,
        width: 112,
        height: 150,
        compact: true,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-left-2',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 140,
        y: 252,
        width: 126,
        height: 150,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-left-3',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 270,
        y: 252,
        width: 128,
        height: 150,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-center',
        label: 'Hall Lantai 1',
        note: 'Non-peminjaman',
        x: 402,
        y: 252,
        width: 156,
        height: 150,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-right-1',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 562,
        y: 252,
        width: 128,
        height: 150,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-right-2',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 694,
        y: 252,
        width: 126,
        height: 150,
      },
      {
        kind: 'non-bookable',
        id: 'a-l1-bot-right-3',
        label: 'Area Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 824,
        y: 252,
        width: 112,
        height: 150,
        compact: true,
      },
    ],
  },
  {
    kind: 'gedung-a',
    buildingId: 'A',
    floorNumber: 2,
    svgHeight: 492,
    slots: [
      // Ruang CawaLoka (Kubah Tengah Atas — Bookable, konfirmasi penjaga)
      {
        kind: 'room',
        roomCode: '20.1A.02.CAWALOKA',
        fallbackCode: 'CawaLoka',
        x: 410,
        y: 24,
        width: 140,
        height: 112,
        doorEdge: 'bottom-right',
        isArch: true,
      },
      // Baris Atas
      {
        kind: 'non-bookable',
        id: 'a-l2-20-1a-01-012',
        label: 'Ruang 01.012',
        code: '20.1A.01.012',
        note: 'Non-peminjaman',
        x: 24,
        y: 126,
        width: 92,
        height: 138,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'stairs',
        id: 'a-l2-stairs-left',
        x: 120,
        y: 126,
        width: 48,
        height: 138,
      },
      {
        kind: 'room',
        roomCode: '20.1A.02.JURNAL',
        fallbackCode: 'A2.JURNAL',
        x: 172,
        y: 126,
        width: 126,
        height: 138,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'non-bookable',
        id: 'a-l2-kaprodi-pgsd',
        label: 'Ruang Kaprodi PGSD',
        note: 'Non-peminjaman',
        x: 302,
        y: 126,
        width: 112,
        height: 138,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'corridor',
        id: 'a-l2-selasar-tengah',
        label: 'SELASAR',
        x: 418,
        y: 142,
        width: 124,
        height: 122,
      },
      {
        kind: 'non-bookable',
        id: 'a-l2-kaprodi-pgpaud',
        label: 'Ruang Kaprodi PGPAUD',
        note: 'Non-peminjaman',
        x: 546,
        y: 126,
        width: 112,
        height: 138,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'room',
        roomCode: '20.1A.02.007',
        fallbackCode: 'A2.007',
        x: 662,
        y: 126,
        width: 126,
        height: 138,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'stairs',
        id: 'a-l2-stairs-right',
        x: 792,
        y: 126,
        width: 48,
        height: 138,
      },
      {
        kind: 'non-bookable',
        id: 'a-l2-mushola',
        label: 'Mushola Dosen & Karyawan',
        note: 'Non-peminjaman',
        x: 844,
        y: 126,
        width: 92,
        height: 138,
        doorEdge: 'bottom-left',
      },
      // Koridor Horizontal Tengah
      {
        kind: 'corridor',
        id: 'a-l2-corridor',
        label: 'KORIDOR LANTAI 2',
        x: 24,
        y: 270,
        width: 912,
        height: 44,
      },
      // Baris Bawah
      {
        kind: 'toilet',
        id: 'a-l2-toilet-left',
        x: 24,
        y: 320,
        width: 108,
        height: 146,
      },
      {
        kind: 'non-bookable',
        id: 'a-l2-dosen-pgsd',
        label: 'Ruang Dosen PGSD',
        note: 'Non-peminjaman',
        x: 138,
        y: 320,
        width: 338,
        height: 146,
        doorEdge: 'top-right',
      },
      {
        kind: 'non-bookable',
        id: 'a-l2-dosen-pgpaud',
        label: 'Ruang Dosen PGPAUD',
        note: 'Non-peminjaman',
        x: 482,
        y: 320,
        width: 340,
        height: 146,
        doorEdge: 'top-right',
      },
      {
        kind: 'toilet',
        id: 'a-l2-toilet-right',
        x: 828,
        y: 320,
        width: 108,
        height: 146,
      },
    ],
  },
  {
    kind: 'gedung-a',
    buildingId: 'A',
    floorNumber: 3,
    svgHeight: 460,
    slots: [
      // Sayap Kiri (Non-bookable, Tangga, Koridor, Toilet)
      {
        kind: 'non-bookable',
        id: 'a-l3-left-util-top',
        label: 'Ruang Utilitas',
        note: 'Non-peminjaman',
        x: 24,
        y: 30,
        width: 72,
        height: 140,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'stairs',
        id: 'a-l3-stairs-left',
        x: 100,
        y: 30,
        width: 44,
        height: 140,
      },
      {
        kind: 'non-bookable',
        id: 'a-l3-left-block-top',
        label: 'Ruang Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 148,
        y: 30,
        width: 110,
        height: 140,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'corridor',
        id: 'a-l3-corridor-left',
        label: 'KORIDOR',
        x: 24,
        y: 176,
        width: 234,
        height: 106,
      },
      {
        kind: 'toilet',
        id: 'a-l3-toilet-left',
        x: 24,
        y: 288,
        width: 110,
        height: 144,
      },
      {
        kind: 'non-bookable',
        id: 'a-l3-left-block-bot',
        label: 'Ruang Non-Peminjaman',
        note: 'Non-peminjaman',
        x: 138,
        y: 288,
        width: 120,
        height: 144,
        doorEdge: 'top-left',
      },
      // Tengah-Kiri: Ruang Auditorium Bumi Siliwangi (Khusus UKM / ORMAWA)
      {
        kind: 'room',
        roomCode: '20.1A.03.AUDIT',
        fallbackCode: 'Auditorium A3',
        x: 266,
        y: 30,
        width: 294,
        height: 402,
        doorEdge: 'bottom-left',
      },
      // Sayap Kanan Atas: LabKom Game & Inovasi, Photography Studio, Tangga, Recording Room
      {
        kind: 'room',
        roomCode: '20.1A.03.011',
        fallbackCode: 'A3.012',
        x: 568,
        y: 30,
        width: 112,
        height: 164,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'room',
        roomCode: '20.1A.03.010',
        fallbackCode: 'A3.011',
        x: 684,
        y: 30,
        width: 112,
        height: 164,
        doorEdge: 'bottom-left',
      },
      {
        kind: 'stairs',
        id: 'a-l3-stairs-right',
        x: 800,
        y: 30,
        width: 44,
        height: 164,
      },
      {
        kind: 'room',
        roomCode: 'A3.010',
        x: 848,
        y: 30,
        width: 88,
        height: 164,
        doorEdge: 'bottom-left',
      },
      // Koridor Sayap Kanan
      {
        kind: 'corridor',
        id: 'a-l3-corridor-right',
        label: 'KORIDOR LANTAI 3',
        x: 568,
        y: 200,
        width: 368,
        height: 48,
      },
      // Sayap Kanan Bawah: Ruang A2, LabKom Multimedia, Toilet
      {
        kind: 'room',
        roomCode: '20.1A.03.A2',
        fallbackCode: 'Ruang A2',
        x: 568,
        y: 254,
        width: 112,
        height: 178,
        doorEdge: 'top-right',
      },
      {
        kind: 'room',
        roomCode: '20.1A.03.005',
        fallbackCode: 'A3.006',
        x: 684,
        y: 254,
        width: 140,
        height: 178,
        doorEdge: 'top-right',
      },
      {
        kind: 'toilet',
        id: 'a-l3-toilet-right',
        x: 828,
        y: 254,
        width: 108,
        height: 178,
      },
    ],
  },

  // Gedung B — Denah 5 Lantai (Courtyard 2-Row Layout)
  {
    kind: 'courtyard',
    buildingId: 'B',
    floorNumber: 1,
    centerLabel: 'LOBBY GEDUNG B',
    centerSublabel: 'Dapat Dipinjam',
    centerRoomCode: 'B.01.LOBBY',
    topLeftSlots: [
      {
        kind: 'non-bookable',
        id: 'b-l1-dosen-rpl',
        roomNumber: 6,
        label: 'Ruang Dosen Prodi RPL',
        note: 'Non-peminjaman',
        flex: 1,
      },
      {
        kind: 'non-bookable',
        id: 'b-l1-kaprodi-rpl',
        roomNumber: 5,
        label: 'Ruang Ketua Prodi RPL',
        note: 'Non-peminjaman',
        flex: 1,
      },
    ],
    topRightSlot: {
      kind: 'non-bookable',
      id: 'b-l1-dosen-umum',
      roomNumber: 4,
      label: 'Ruang Dosen',
      note: 'Non-peminjaman',
      flex: 1,
    },
    bottomSlots: [
      {
        kind: 'non-bookable',
        id: 'b-l1-dosen-pmm',
        roomNumber: 7,
        label: 'Ruang Dosen Prodi Pendidikan Multimedia',
        note: 'Non-peminjaman',
        flex: 1,
      },
      {
        kind: 'non-bookable',
        id: 'b-l1-kaprodi-pmm',
        roomNumber: 8,
        label: 'Ruang Ketua Prodi Pendidikan Multimedia',
        note: 'Non-peminjaman',
        flex: 1,
      },
      {
        kind: 'entrance',
        roomNumber: 1,
        label: 'Pintu Masuk',
        flex: 0.9,
      },
      {
        kind: 'non-bookable',
        id: 'b-l1-kaprodi-tekkom',
        roomNumber: 2,
        label: 'Ruang Ketua Prodi Teknik Komputer',
        note: 'Non-peminjaman',
        flex: 1,
      },
      {
        kind: 'non-bookable',
        id: 'b-l1-dosen-tekkom',
        roomNumber: 3,
        label: 'Ruang Dosen Prodi Teknik Komputer',
        note: 'Non-peminjaman',
        flex: 1,
      },
    ],
  },
  {
    kind: 'courtyard',
    buildingId: 'B',
    floorNumber: 2,
    centerLabel: 'AREA TENGAH',
    topLeftSlots: [
      { kind: 'room', roomCode: 'B.02.006', flex: 1 },
      {
        kind: 'non-bookable',
        id: 'b-l2-lab-rpl',
        roomNumber: 4,
        label: 'Ruang Laboratorium (Lab RPL)',
        code: 'B.02.005',
        note: 'Non-peminjaman',
        flex: 1,
      },
    ],
    topRightSlot: { kind: 'room', roomCode: 'B.02.002', flex: 1 },
    bottomSlots: [
      { kind: 'room', roomCode: 'B.02.007', flex: 1 },
      {
        kind: 'room',
        roomCode: 'B.02.009',
        flex: 1.45,
        subZones: ['Ruang OP', 'Microteaching', 'Observer'],
      },
      {
        kind: 'non-bookable',
        id: 'b-l2-kaprodi-mpgsd',
        roomNumber: 1,
        label: 'Ruang Ketua Prodi Magister PGSD',
        note: 'Non-peminjaman',
        flex: 1.05,
      },
      {
        kind: 'non-bookable',
        id: 'b-l2-dosen-mpgsd',
        roomNumber: 2,
        label: 'Ruang Dosen Prodi Magister PGSD',
        note: 'Non-peminjaman',
        flex: 1.05,
      },
    ],
  },
  {
    kind: 'courtyard',
    buildingId: 'B',
    floorNumber: 3,
    centerLabel: 'AREA TENGAH',
    topLeftSlots: [
      { kind: 'room', roomCode: 'B.03.006', flex: 1 },
      { kind: 'room', roomCode: 'B.03.005', flex: 1 },
    ],
    topRightSlot: { kind: 'room', roomCode: 'B.03.002', flex: 1 },
    bottomSlots: [
      { kind: 'room', roomCode: 'B.03.007', flex: 1 },
      {
        kind: 'room',
        roomCode: 'B.03.009',
        flex: 1.45,
        subZones: ['Ruang OP', 'Microteaching', 'Observer'],
      },
      { kind: 'room', roomCode: 'B.03.000', flex: 1.05 },
      { kind: 'room', roomCode: 'B.03.001', flex: 1.05 },
    ],
  },
  {
    kind: 'courtyard',
    buildingId: 'B',
    floorNumber: 4,
    centerLabel: 'AREA TENGAH',
    topLeftSlots: [
      { kind: 'room', roomCode: 'B.04.006', flex: 1 },
      { kind: 'room', roomCode: 'B.04.005', flex: 1 },
    ],
    topRightSlot: { kind: 'room', roomCode: 'B.04.002', flex: 1 },
    bottomSlots: [
      {
        kind: 'non-bookable',
        id: 'b-l4-perpustakaan',
        roomNumber: 6,
        label: 'Ruang Perpustakaan',
        code: 'B.04.007',
        note: 'Non-peminjaman',
        flex: 2.55,
      },
      { kind: 'room', roomCode: 'B.04.000', flex: 1 },
      { kind: 'room', roomCode: 'B.04.001', flex: 1 },
    ],
  },
  {
    kind: 'courtyard',
    buildingId: 'B',
    floorNumber: 5,
    centerLabel: 'AREA TENGAH',
    topLeftSlots: [
      { kind: 'room', roomCode: 'B.05.006', flex: 1 },
      { kind: 'room', roomCode: 'B.05.005', flex: 1 },
    ],
    topRightSlot: { kind: 'room', roomCode: 'B.05.002', flex: 1 },
    bottomSlots: [
      { kind: 'room', roomCode: 'B.05.007', flex: 1 },
      { kind: 'room', roomCode: 'B.05.008', flex: 1 },
      {
        kind: 'room',
        roomCode: 'B.05.009',
        flex: 1,
        hasFoldingWallLeft: true,
        hasFoldingWallRight: true,
      },
      { kind: 'room', roomCode: 'B.05.000', flex: 1 },
      { kind: 'room', roomCode: 'B.05.001', flex: 1 },
    ],
  },

  // Gedung E — Denah 3 Lantai (Single-Wing Layout)
  {
    kind: 'single-wing',
    buildingId: 'E',
    floorNumber: 1,
    hasToilet: true,
    hasStairs: true,
    leftWingRoomCodes: ['20.4E.01.004', '20.4E.01.003'],
    rightWingRoomCodes: ['20.4E.01.000', 'CBR 1.420.10.01.079'],
  },
  {
    kind: 'single-wing',
    buildingId: 'E',
    floorNumber: 2,
    hasToilet: true,
    hasStairs: true,
    leftWingRoomCodes: ['20.4E.02.006', '20.4E.02.005'],
    rightWingRoomCodes: ['20.4E.02.002', '20.4E.02.001'],
  },
  {
    kind: 'single-wing',
    buildingId: 'E',
    floorNumber: 3,
    hasToilet: false,
    hasStairs: true,
    leftWingRoomCodes: ['20.4E.03.003', '20.4E.03.002'],
    rightWingRoomCodes: ['20.4E.03.001', '20.4E.03.000'],
  },

  // Gedung F — Denah 1 Lantai (6 ruangan sejajar: Probumsil, KSR, Lab IPA, Counseling Room, Labkom SmartClass, Poliklinik)
  {
    kind: 'gedung-a',
    buildingId: 'F',
    floorNumber: 1,
    svgHeight: 248,
    slots: [
      {
        kind: 'non-bookable',
        id: 'f-l1-probumsil',
        label: 'Probumsil',
        code: '20.4F.01.005',
        note: 'Non-peminjaman',
        x: 24,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'non-bookable',
        id: 'f-l1-ksr',
        label: 'KSR',
        code: '20.4F.01.004',
        note: 'Non-peminjaman',
        x: 177,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'room',
        roomCode: '20.4F.01.003',
        fallbackCode: 'F1.003',
        x: 330,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'room',
        roomCode: '20.4F.01.002',
        fallbackCode: 'F1.002',
        x: 483,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'room',
        roomCode: '20.4F.01.001',
        fallbackCode: 'F1.001',
        x: 636,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
      {
        kind: 'non-bookable',
        id: 'f-l1-poliklinik',
        label: 'Poliklinik',
        code: '20.4F.01.000',
        note: 'Non-peminjaman',
        x: 789,
        y: 34,
        width: 147,
        height: 180,
        doorEdge: 'bottom-right',
      },
    ],
  },
] as const;

export function getRoomPolicyMeta(
  code: string,
  shortCode?: string | null,
): Pick<
  BookableRoom,
  'learningOnly' | 'organizationOnly' | 'bookingNote' | 'requiresContactPopup'
> {
  const candidates = [code, shortCode]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.trim().toUpperCase());

  for (const list of Object.values(CUSTOM_BUILDING_ROOMS)) {
    if (!list) continue;
    for (const room of list) {
      const roomKeys = [room.code, room.shortCode]
        .filter((v): v is string => Boolean(v && v.trim()))
        .map((v) => v.trim().toUpperCase());
      if (candidates.some((c) => roomKeys.includes(c))) {
        return {
          learningOnly: room.learningOnly,
          organizationOnly: room.organizationOnly,
          bookingNote: room.bookingNote,
          requiresContactPopup: room.requiresContactPopup,
        };
      }
    }
  }
  return {};
}

export function getFloorPlan(
  buildingId: BookableBuildingId,
  floorNumber: number,
): FloorPlanLayout | null {
  return (
    FLOOR_PLANS.find(
      (plan) =>
        plan.buildingId === buildingId && plan.floorNumber === floorNumber,
    ) ?? null
  );
}

export function getDefaultFloorForBuilding(
  building: BuildingConfig,
  buildingRooms: readonly BookableRoom[],
): number {
  const firstActiveFloor = building.floors.find((f) =>
    buildingRooms.some((r) => r.floor === f.floorNumber),
  );
  return firstActiveFloor?.floorNumber ?? building.floors[0]?.floorNumber ?? 1;
}

const ROOM_CODE_PATTERN = /^([ABE])(\d+)\./i;

function classifyRoom(label: string): {
  category: RoomCategory;
  capacity: number;
  facilities: readonly string[];
  displayName: string;
} {
  const upper = label.trim().toUpperCase();

  if (
    upper.includes('STUDIO FOTO') ||
    upper.includes('AUDIO') ||
    upper.includes('INOVASI TEKNOLOGI')
  ) {
    return {
      category: 'Studio & Media',
      capacity: 28,
      facilities: [
        'Perangkat Produksi Media',
        'Peredam Akustik',
        'AC',
        'Wi-Fi',
      ],
      displayName: label.trim(),
    };
  }

  if (upper.includes('LABKOM')) {
    return {
      category: 'Laboratorium',
      capacity: 36,
      facilities: ['PC Praktikum', 'Proyektor', 'AC', 'Jaringan LAN & Wi-Fi'],
      displayName: label.trim(),
    };
  }

  if (upper.includes('LAB')) {
    return {
      category: 'Laboratorium',
      capacity: 32,
      facilities: ['Meja Praktikum', 'Proyektor', 'AC', 'Wi-Fi Kampus'],
      displayName: label.trim(),
    };
  }

  if (upper.includes('AULA') || upper.includes('RAPAT')) {
    return {
      category: 'Aula & Rapat',
      capacity: 60,
      facilities: ['Sound System', 'Proyektor', 'AC', 'Wi-Fi Kampus'],
      displayName: label.trim(),
    };
  }

  return {
    category: 'Ruang Kelas',
    capacity: 40,
    facilities: ['Kursi Kuliah', 'Proyektor', 'Whiteboard', 'AC'],
    displayName: label.trim(),
  };
}

/**
 * Membangun daftar ruangan yang dapat dipinjam secara ketat hanya untuk
 * Gedung A, Gedung B, dan Gedung E.
 * Gedung yang sudah memiliki konfigurasi resmi pada CUSTOM_BUILDING_ROOMS
 * (Gedung B dan Gedung E) menggunakan daftar resmi tersebut dan tetap
 * menautkan jadwal ke `jadwalRooms` melalui `shortCode`.
 */
export function buildBookableRooms(
  jadwalRooms: readonly Ruangan[],
): BookableRoom[] {
  const parsed: BookableRoom[] = [];
  const jadwalByCode = new Map<string, number>();

  for (const r of jadwalRooms) {
    jadwalByCode.set(r.kode.trim().toUpperCase(), r.urutan);
  }

  for (const buildingId of ['A', 'B', 'E', 'F'] as const) {
    const customList = CUSTOM_BUILDING_ROOMS[buildingId];
    if (!customList) continue;

    for (const item of customList) {
      const matchedOrder =
        jadwalByCode.get(item.code.trim().toUpperCase()) ??
        (item.shortCode
          ? jadwalByCode.get(item.shortCode.trim().toUpperCase())
          : undefined);
      parsed.push({
        ...item,
        jadwalRoomId: matchedOrder ?? item.jadwalRoomId,
      });
    }
  }

  for (const room of jadwalRooms) {
    const match = ROOM_CODE_PATTERN.exec(room.kode.trim());
    if (!match) {
      continue;
    }

    const buildingId = match[1]?.toUpperCase() as
      BookableBuildingId | undefined;
    const floor = Number(match[2]);

    if (
      !buildingId ||
      (buildingId !== 'A' && buildingId !== 'B' && buildingId !== 'E') ||
      !Number.isFinite(floor) ||
      floor < 1
    ) {
      continue;
    }

    if (CUSTOM_BUILDING_ROOMS[buildingId]) {
      continue;
    }

    const meta = classifyRoom(room.label);
    const formattedName =
      meta.displayName === 'Ruang Kelas'
        ? `Ruang Kelas ${room.kode.trim()}`
        : meta.displayName;

    parsed.push({
      id: `room-${room.kode.trim().toLowerCase()}`,
      code: room.kode.trim(),
      name: formattedName,
      buildingId,
      floor,
      category: meta.category,
      capacity: meta.capacity,
      facilities: meta.facilities,
      jadwalRoomId: room.urutan,
    });
  }

  return parsed.sort((a, b) => {
    if (a.buildingId !== b.buildingId) {
      return a.buildingId.localeCompare(b.buildingId);
    }
    if (a.floor !== b.floor) {
      return a.floor - b.floor;
    }
    if (a.roomNumber !== undefined && b.roomNumber !== undefined) {
      return a.roomNumber - b.roomNumber;
    }
    return a.code.localeCompare(b.code);
  });
}

const WEEKDAY_MAP: Record<number, DayName | null> = {
  0: null,
  1: 'SENIN',
  2: 'SELASA',
  3: 'RABU',
  4: 'KAMIS',
  5: 'JUMAT',
  6: null,
};

const INDONESIAN_DAY_NAMES: readonly string[] = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function getDayNameFromDate(isoDate: string): DayName | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [year, month, day] = parts;
  if (!year || !month || !day) {
    return null;
  }
  const dateObj = new Date(year, month - 1, day);
  return WEEKDAY_MAP[dateObj.getDay()] ?? null;
}

export function getIndonesianDayNameFromDate(isoDate: string): string | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [year, month, day] = parts;
  if (!year || !month || !day) {
    return null;
  }
  const dateObj = new Date(year, month - 1, day);
  return INDONESIAN_DAY_NAMES[dateObj.getDay()] ?? null;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
