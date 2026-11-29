import { Alert, Badge, Button } from '../../../shared/ui';
import { LoanItemCatalog } from '../components/LoanItemCatalog';
import { LoanRecordsTable } from '../components/LoanRecordsTable';
import { LoanRequestModal } from '../components/LoanRequestModal';
import { LoanSummaryStats } from '../components/LoanSummaryStats';
import type { BorrowerType } from '../data/peminjamanBarang';
import { usePeminjamanBarang } from '../hooks/usePeminjamanBarang';

export interface PeminjamanBarangPageProps {
  initialVerifiedRole?: BorrowerType;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function PeminjamanBarangPage({
  initialVerifiedRole = 'pj_mahasiswa',
}: PeminjamanBarangPageProps) {
  const {
    activeUser,
    verifiedRole,
    visibleItems,
    userRecords,
    formValues,
    isFormModalOpen,
    errors,
    modalError,
    pageFeedback,
    catalogFilter,
    selectedItem,
    maxAllowedForSelected,
    totalAvailableUnits,
    activeLoansCount,
    pendingLoansCount,
    setCatalogFilter,
    handleSwitchVerifiedUser,
    updateField,
    handleItemSelectInForm,
    handleOpenLoanModal,
    handleCloseModal,
    handleResetForm,
    handleSubmit,
    handleCancelLoan,
  } = usePeminjamanBarang(initialVerifiedRole);

  const itemNamesHint =
    verifiedRole === 'pj_mahasiswa'
      ? 'HDMI, Proyektor'
      : 'HDMI, Proyektor, Speaker';

  return (
    <div className="mhs-loan-page">
      <section className="mhs-loan-hero" aria-label="Peminjaman Barang">
        <div className="mhs-loan-hero__content">
          <div className="mhs-loan-hero__eyebrow">
            LAYANAN INVENTARIS &amp; LOGISTIK RPL
          </div>
          <h3 className="mhs-loan-hero__title">Peminjaman Barang</h3>
          <p className="mhs-loan-hero__subtitle">
            {verifiedRole === 'pj_mahasiswa'
              ? 'Akun terverifikasi sebagai PJ Mahasiswa: tampilkan perangkat kebutuhan kuliah (Kabel HDMI dan Proyektor) siap pakai.'
              : 'Akun terverifikasi sebagai Organisasi Mahasiswa: seluruh perangkat (Kabel HDMI, Proyektor, dan Speaker) tersedia untuk kebutuhan kegiatan.'}
          </p>

          <div
            className="mhs-loan-hero__user"
            aria-label="Status Verifikasi Peminjam"
          >
            <span className="mhs-loan-hero__avatar" aria-hidden="true">
              {getInitials(activeUser.name)}
            </span>
            <div className="mhs-loan-hero__identity">
              <strong>
                {activeUser.name} ({activeUser.nim})
              </strong>
              {activeUser.organizationName ? (
                <span className="mhs-loan-hero__org">
                  • {activeUser.organizationName}
                </span>
              ) : null}
            </div>
            <Badge tone="success">{activeUser.verificationLabel}</Badge>
          </div>
        </div>

        <div className="mhs-loan-hero__aside">
          <div className="mhs-loan-hero__switcher-card">
            <span className="mhs-loan-hero__switcher-label">Simulasi Akun</span>
            <div
              className="mhs-loan-hero__switcher-actions"
              role="group"
              aria-label="Simulasi Akun Terverifikasi"
            >
              <Button
                size="sm"
                variant={
                  verifiedRole === 'pj_mahasiswa' ? 'primary' : 'outline'
                }
                onClick={() => handleSwitchVerifiedUser('pj_mahasiswa')}
              >
                Akun PJ Mahasiswa
              </Button>
              <Button
                size="sm"
                variant={
                  verifiedRole === 'organisasi_mahasiswa'
                    ? 'primary'
                    : 'outline'
                }
                onClick={() => handleSwitchVerifiedUser('organisasi_mahasiswa')}
              >
                Akun Organisasi Mahasiswa
              </Button>
            </div>
          </div>
        </div>
      </section>

      <LoanSummaryStats
        itemCount={visibleItems.length}
        itemNamesHint={itemNamesHint}
        totalAvailableUnits={totalAvailableUnits}
        activeLoansCount={activeLoansCount}
        pendingLoansCount={pendingLoansCount}
      />

      {pageFeedback ? (
        <Alert tone={pageFeedback.tone}>{pageFeedback.message}</Alert>
      ) : null}

      <LoanItemCatalog
        items={visibleItems}
        verifiedRole={verifiedRole}
        catalogFilter={catalogFilter}
        activeModalItemId={isFormModalOpen ? formValues.itemId : null}
        onCatalogFilterChange={setCatalogFilter}
        onOpenLoanModal={handleOpenLoanModal}
      />

      <LoanRecordsTable
        records={userRecords}
        verifiedRole={verifiedRole}
        onCancelLoan={handleCancelLoan}
      />

      {isFormModalOpen && selectedItem ? (
        <LoanRequestModal
          items={visibleItems}
          selectedItem={selectedItem}
          formValues={formValues}
          errors={errors}
          modalError={modalError}
          maxAllowedQuantity={maxAllowedForSelected}
          onClose={handleCloseModal}
          onReset={handleResetForm}
          onSubmit={handleSubmit}
          onItemChange={handleItemSelectInForm}
          onUpdateField={updateField}
        />
      ) : null}
    </div>
  );
}
