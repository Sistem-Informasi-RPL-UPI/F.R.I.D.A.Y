import { Alert, Badge, Button, Card } from '../../../shared/ui';
import { LoanItemCatalog } from '../components/LoanItemCatalog';
import { LoanRecordsTable } from '../components/LoanRecordsTable';
import { LoanRequestModal } from '../components/LoanRequestModal';
import { LoanSummaryStats } from '../components/LoanSummaryStats';
import type { BorrowerType } from '../data/peminjamanBarang';
import { usePeminjamanBarang } from '../hooks/usePeminjamanBarang';

export interface PeminjamanBarangPageProps {
  initialVerifiedRole?: BorrowerType;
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
      <header className="mhs-loan-header">
        <div>
          <h3 className="mhs-loan-header__title">
            Peminjaman Barang &amp; Sarana Kampus
          </h3>
          <p className="mhs-loan-header__desc">
            Daftar barang dan formulir menyesuaikan status verifikasi akun Anda
            (PJ Mahasiswa untuk kebutuhan kuliah atau Organisasi Mahasiswa untuk
            kebutuhan kegiatan).
          </p>
        </div>
        <div className="mhs-loan-header__badges">
          <Badge tone="primary">
            {visibleItems.length} Inventaris Tersedia
          </Badge>
          <Badge tone="secondary">Lab &amp; Logistik RPL</Badge>
        </div>
      </header>

      <section aria-label="Status Verifikasi Peminjam">
        <Card className="mhs-loan-user-bar">
          <div className="mhs-loan-user-bar__info">
            <div className="mhs-loan-user-bar__identity">
              <strong>
                {activeUser.name} ({activeUser.nim})
              </strong>
              {activeUser.organizationName ? (
                <span className="mhs-loan-meta-text">
                  • {activeUser.organizationName}
                </span>
              ) : null}
              <Badge tone="success">{activeUser.verificationLabel}</Badge>
            </div>
            <p className="mhs-loan-user-bar__desc">
              {verifiedRole === 'pj_mahasiswa'
                ? 'Akun terverifikasi sebagai PJ Mahasiswa: hanya perangkat kebutuhan kuliah (Kabel HDMI dan Proyektor) yang ditampilkan.'
                : 'Akun terverifikasi sebagai Organisasi Mahasiswa: seluruh perangkat (Kabel HDMI, Proyektor, dan Speaker) tersedia untuk kebutuhan kegiatan.'}
            </p>
          </div>

          <div
            className="mhs-loan-user-bar__actions"
            role="group"
            aria-label="Simulasi Akun Terverifikasi"
          >
            <Button
              size="sm"
              variant={verifiedRole === 'pj_mahasiswa' ? 'primary' : 'outline'}
              onClick={() => handleSwitchVerifiedUser('pj_mahasiswa')}
            >
              Akun PJ Mahasiswa
            </Button>
            <Button
              size="sm"
              variant={
                verifiedRole === 'organisasi_mahasiswa' ? 'primary' : 'outline'
              }
              onClick={() => handleSwitchVerifiedUser('organisasi_mahasiswa')}
            >
              Akun Organisasi Mahasiswa
            </Button>
          </div>
        </Card>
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
