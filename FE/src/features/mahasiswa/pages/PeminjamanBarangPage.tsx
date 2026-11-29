import { Alert, Badge } from '../../../shared/ui';
import { LoanItemCatalog } from '../components/LoanItemCatalog';
import { LoanRecordsTable } from '../components/LoanRecordsTable';
import { LoanRequestModal } from '../components/LoanRequestModal';
import type { BorrowerType } from '../data/peminjamanBarang';
import { usePeminjamanBarang } from '../hooks/usePeminjamanBarang';

export interface PeminjamanBarangPageProps {
  verifiedRole?: BorrowerType;
}

export function PeminjamanBarangPage({
  verifiedRole = 'pj_mahasiswa',
}: PeminjamanBarangPageProps) {
  const {
    activeUser,
    visibleItems,
    userRecords,
    formValues,
    isFormModalOpen,
    errors,
    modalError,
    pageFeedback,
    selectedItem,
    maxAllowedForSelected,
    updateField,
    handleItemSelectInForm,
    handleOpenLoanModal,
    handleCloseModal,
    handleResetForm,
    handleSubmit,
    handleCancelLoan,
  } = usePeminjamanBarang(verifiedRole);

  return (
    <div className="mhs-loan-page">
      <header className="mhs-loan-header">
        <div>
          <h3 className="mhs-loan-header__title">
            Peminjaman Barang &amp; Sarana Kampus
          </h3>
          <p className="mhs-loan-header__desc">
            {verifiedRole === 'pj_mahasiswa'
              ? `${activeUser.name} (${activeUser.nim}) — Menampilkan perangkat kebutuhan kuliah (Kabel HDMI dan Proyektor).`
              : `${activeUser.name} (${activeUser.nim})${activeUser.organizationName ? ` • ${activeUser.organizationName}` : ''} — Menampilkan seluruh perangkat untuk kebutuhan kegiatan.`}
          </p>
        </div>
        <div className="mhs-loan-header__badges">
          <Badge tone="success">{activeUser.verificationLabel}</Badge>
          <Badge tone="secondary">Lab &amp; Logistik RPL</Badge>
        </div>
      </header>

      {pageFeedback ? (
        <Alert tone={pageFeedback.tone}>{pageFeedback.message}</Alert>
      ) : null}

      <LoanItemCatalog
        items={visibleItems}
        verifiedRole={verifiedRole}
        activeModalItemId={isFormModalOpen ? formValues.itemId : null}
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
