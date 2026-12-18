import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../shared/api/client';
import { EmptyState, ErrorState } from '@/shared/components';
import { Badge, Card } from '../../../shared/ui';

interface Building {
  id: number;
  code: string;
  name: string;
  rooms_count?: number;
}

interface Room {
  id: number;
  code: string;
  name: string;
  capacity: number;
  room_type: string;
  building?: { code: string };
}

interface Item {
  id: number;
  code: string;
  name: string;
  total_stock: number;
  available_stock: number;
  condition: string;
}

export function FacilitiesPage() {
  const facilities = useQuery({
    queryKey: ['facilities', 'overview'],
    retry: false,
    queryFn: async ({ signal }) => {
      const [buildings, rooms, items] = await Promise.all([
        apiRequest<{ data: Building[] }>('/api/v1/facilities/buildings', {
          signal,
        }),
        apiRequest<{ data: Room[] }>('/api/v1/facilities/rooms', { signal }),
        apiRequest<{ data: Item[] }>('/api/v1/facilities/items', { signal }),
      ]);
      return {
        buildings: buildings.data,
        rooms: rooms.data,
        items: items.data,
      };
    },
  });
  const { buildings = [], rooms = [], items = [] } = facilities.data ?? {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h3>Manajemen Fasilitas Kampus</h3>
        <p style={{ color: 'var(--color-ink-secondary)', margin: 0 }}>
          Master data gedung, ruangan kuliah/lab, dan inventaris barang.
        </p>
      </header>

      {facilities.isPending ? (
        <p role="status">Memuat data fasilitas…</p>
      ) : facilities.isError ? (
        <ErrorState
          title="Data fasilitas gagal dimuat"
          onRetry={() => void facilities.refetch()}
          isRetrying={facilities.isFetching}
        />
      ) : (
        <div className="ds-grid">
          <div className="ds-col-4">
            <Card>
              <h6>Gedung ({buildings.length})</h6>
              {buildings.length === 0 && (
                <EmptyState title="Belum ada gedung" />
              )}
              {buildings.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: '0.4rem 0',
                    borderBottom: '1px solid var(--color-border)',
                  }}
                >
                  <strong>{b.code}</strong> — {b.name}
                </div>
              ))}
            </Card>
          </div>
          <div className="ds-col-4">
            <Card>
              <h6>Ruangan ({rooms.length})</h6>
              {rooms.length === 0 && <EmptyState title="Belum ada ruangan" />}
              {rooms.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '0.4rem 0',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    <strong>{r.code}</strong> ({r.capacity})
                  </span>
                  <Badge tone="primary">{r.room_type}</Badge>
                </div>
              ))}
            </Card>
          </div>
          <div className="ds-col-4">
            <Card>
              <h6>Barang ({items.length})</h6>
              {items.length === 0 && <EmptyState title="Belum ada barang" />}
              {items.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '0.4rem 0',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>
                    <strong>{item.name}</strong>
                  </span>
                  <Badge tone="secondary">
                    {item.available_stock}/{item.total_stock}
                  </Badge>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
