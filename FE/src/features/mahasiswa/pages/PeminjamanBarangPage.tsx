import { Alert } from '../../../shared/ui';
import { LoanItemCatalog } from '../components/LoanItemCatalog';
import { LoanBasketView } from '../components/LoanBasketView';
import { LoanRecordsTable } from '../components/LoanRecordsTable';
import { LoanRequestModal } from '../components/LoanRequestModal';
import type { BorrowerType } from '../data/peminjamanBarang';
import { usePeminjamanBarang } from '../hooks/usePeminjamanBarang';

export interface PeminjamanBarangPageProps {
  verifiedRole?: BorrowerType;
}

function OrganisasiLoanView({ verifiedRole }: { verifiedRole: BorrowerType }) {
  const {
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

export function PeminjamanBarangPage({
  verifiedRole = 'pj_mahasiswa',
}: PeminjamanBarangPageProps) {
  if (verifiedRole === 'pj_mahasiswa') {
    return <LoanBasketView />;
  }

  return <OrganisasiLoanView verifiedRole={verifiedRole} />;
}
