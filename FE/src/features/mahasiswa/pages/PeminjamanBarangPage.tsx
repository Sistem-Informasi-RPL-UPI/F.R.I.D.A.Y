import { Alert, Badge } from '../../../shared/ui';
import { LoanItemCatalog } from '../components/LoanItemCatalog';
import { LoanRecordsTable } from '../components/LoanRecordsTable';
import { LoanRequestModal } from '../components/LoanRequestModal';
import { LoanRoleSelector } from '../components/LoanRoleSelector';
import { LoanSummaryStats } from '../components/LoanSummaryStats';
import { usePeminjamanBarang } from '../hooks/usePeminjamanBarang';

export function PeminjamanBarangPage() {
  const {
    items,
    records,
    formValues,
    isFormModalOpen,
    errors,
    modalError,
    pageFeedback,
    filter,
    selectedItem,
    maxAllowedForSelected,
    totalAvailableUnits,
    activeLoansCount,
    pendingLoansCount,
    filteredRecords,
    kuliahCount,
    kegiatanCount,
    setFilter,
    updateField,
    handleRoleChange,
    handleItemSelectInForm,
    handleOpenLoanModal,
    handleCloseModal,
    handleResetForm,
    handleSubmit,
    handleCancelLoan,
  } = usePeminjamanBarang();

  return (
    <div className="mhs-loan-page">
      <header className="mhs-loan-header">
        <div>
          <h3 className="mhs-loan-header__title">
            Peminjaman Barang &amp; Sarana Kampus
          </h3>
          <p className="mhs-loan-header__desc">
            Ajukan peminjaman Kabel HDMI, Proyektor, dan Speaker untuk PJ
            Mahasiswa (kebutuhan kuliah) atau Organisasi Mahasiswa (kebutuhan
            kegiatan).
          </p>
        </div>
        <div className="mhs-loan-header__badges">
          <Badge tone="primary">3 Inventaris Aktif</Badge>
          <Badge tone="secondary">Lab &amp; Logistik RPL</Badge>
        </div>
      </header>

      <LoanSummaryStats
        itemCount={items.length}
        totalAvailableUnits={totalAvailableUnits}
        activeLoansCount={activeLoansCount}
        pendingLoansCount={pendingLoansCount}
      />

      {pageFeedback ? (
        <Alert tone={pageFeedback.tone}>{pageFeedback.message}</Alert>
      ) : null}

      <LoanRoleSelector
        borrowerType={formValues.borrowerType}
        onRoleChange={handleRoleChange}
      />

      <LoanItemCatalog
        items={items}
        borrowerType={formValues.borrowerType}
        activeModalItemId={isFormModalOpen ? formValues.itemId : null}
        onOpenLoanModal={handleOpenLoanModal}
      />

      <LoanRecordsTable
        records={filteredRecords}
        totalCount={records.length}
        kuliahCount={kuliahCount}
        kegiatanCount={kegiatanCount}
        filter={filter}
        onFilterChange={setFilter}
        onCancelLoan={handleCancelLoan}
      />

      {isFormModalOpen && selectedItem ? (
        <LoanRequestModal
          items={items}
          selectedItem={selectedItem}
          formValues={formValues}
          errors={errors}
          modalError={modalError}
          maxAllowedQuantity={maxAllowedForSelected}
          onClose={handleCloseModal}
          onReset={handleResetForm}
          onSubmit={handleSubmit}
          onRoleChange={handleRoleChange}
          onItemChange={handleItemSelectInForm}
          onUpdateField={updateField}
        />
      ) : null}
    </div>
  );
}
