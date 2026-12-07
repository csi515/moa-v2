import React from 'react';
import {
  FileText,
  Printer,
  Copy,
  CheckCircle2,
  Building2,
  Calendar,
  Layers,
  Award,
  Scale,
  ShieldCheck,
  Package,
} from 'lucide-react';
import {
  syncPurchaseOrderToInventoryReceipt,
  type ContractPurchaseOrder,
} from '../domain/procurementPipelineEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import { Button, Modal, StandardDataTable } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

interface PurchaseOrderDocumentViewProps {
  po: ContractPurchaseOrder;
  onSyncToInventory?: (receipts: any[]) => void;
  onClose: () => void;
}

export const PurchaseOrderDocumentView: React.FC<PurchaseOrderDocumentViewProps> = ({
  po,
  onSyncToInventory,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = async () => {
    const textLines = [
      `[공식 발주서 (PO)] ${po.poNumber}`,
      `발주처: 모아 사업장 (구매관리팀)`,
      `수신처(공급사): ${po.vendorName}`,
      `발주일자: ${po.orderDate} / 납기희망일: ${po.deliveryDueDate}`,
      `계약방식: ${po.contractType === 'sole_source' ? '수의계약' : '경쟁입찰'}`,
      `---------------------------------------`,
      ...po.items.map(
        (item, idx) =>
          `${idx + 1}. ${item.itemName} (${item.sku || '-'}) : ${item.quantity}${item.unit} x ${formatCurrency(item.unitPrice)} = ${formatCurrency(item.subtotal)}`
      ),
      `---------------------------------------`,
      `총 발주금액: ${formatCurrency(po.totalAmount)} (VAT 포함)`,
      `결재승인: ${po.approverSignatures.map((a) => `${a.role} ${a.name}`).join(', ')}`,
      `구매사유 및 계약근거: ${po.contractRationaleSummary}`,
    ];

    await navigator.clipboard.writeText(textLines.join('\n'));
    showToast('발주서 전문이 클립보드에 복사되었습니다.', 'info');
  };

  const handleSyncInventory = () => {
    const receipts = syncPurchaseOrderToInventoryReceipt(po);
    if (onSyncToInventory) {
      onSyncToInventory(receipts);
    }
    showToast(`발주 품목 ${receipts.length}건이 창고 '입고 대기' 상태로 등록되었습니다.`, 'success');
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="공식 발주서 (Purchase Order) 및 감사 증빙"
      intent="view"
      maxWidth="4xl"
      headerActions={
        <div className="flex items-center gap-2 print:hidden">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleCopyText}
            leftIcon={<Copy className="w-3.5 h-3.5" />}
          >
            전문 복사
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
          >
            인쇄 / PDF 저장
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSyncInventory}
            leftIcon={<Package className="w-3.5 h-3.5" />}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950"
          >
            재고(Inventory) '입고 대기' 연동
          </Button>
        </div>
      }
    >
      <div className="max-w-4xl mx-auto space-y-6">
          {/* 발주서 타이틀 & 번호 */}
          <div className="flex flex-col md:flex-row md:items-start justify-between border-b-2 border-slate-900 pb-5 gap-4">
            <div>
              <span className="px-2.5 py-1 bg-slate-900 text-white font-mono text-xs font-bold rounded-sm tracking-wider">
                PURCHASE ORDER
              </span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-2">
                발 주 서 (계약 확정)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                패키지: <strong>{po.packageTitle}</strong>
              </p>
            </div>

            <div className="text-right space-y-1 font-mono text-xs">
              <div>
                <span className="text-slate-400">발주번호:</span>{' '}
                <strong className="text-sm font-bold text-slate-900">{po.poNumber}</strong>
              </div>
              <div>
                <span className="text-slate-400">발주일자:</span> {po.orderDate}
              </div>
              <div>
                <span className="text-slate-400">납기희망일:</span>{' '}
                <strong className="text-slate-800">{po.deliveryDueDate}</strong>
              </div>
            </div>
          </div>

          {/* 발주처 및 공급처 정보 블록 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-400 tracking-wider">
                [발주처 (Buyer)]
              </span>
              <p className="font-bold text-sm text-slate-900">모아 사업장 구매관리팀</p>
              <p className="text-slate-600">요청 부서: {po.requesterDepartments.join(', ')}</p>
              <p className="text-slate-500">결재 완료: 전결 규정에 따른 전자서명 완료</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-700 tracking-wider">
                [공급처 (Supplier)]
              </span>
              <p className="font-bold text-sm text-slate-950">{po.vendorName}</p>
              <p className="text-slate-600">
                계약 방식:{' '}
                <strong>
                  {po.contractType === 'sole_source' ? '단독 수의계약' : '경쟁 견적 입찰'}
                </strong>
              </p>
              <p className="text-slate-500">지불 조건: 익월 말 현금 결제 (세금계산서 발행)</p>
            </div>
          </div>

          {/* 품목 명세 테이블 */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <StandardDataTable
              data={po.items.map((item, idx) => ({ ...item, _no: idx + 1 }))}
              keyExtractor={(item) => `${item._no}-${item.itemName}`}
              density="compact"
              columns={[
                {
                  key: 'no',
                  header: 'No',
                  align: 'center',
                  render: (item) => <span className="text-slate-400 font-mono">{item._no}</span>,
                },
                {
                  key: 'sku',
                  header: '품목번호 (SKU)',
                  render: (item) => <span className="font-mono text-slate-600">{item.sku || '-'}</span>,
                },
                {
                  key: 'itemName',
                  header: '품목명 / 규격사양',
                  render: (item) => (
                    <div className="font-bold text-slate-900">
                      {item.itemName}
                      {item.specification && (
                        <span className="block text-[11px] font-normal text-slate-400">
                          {item.specification}
                        </span>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'quantity',
                  header: '수량',
                  align: 'right',
                  render: (item) => (
                    <span>
                      {item.quantity} {item.unit}
                    </span>
                  ),
                },
                {
                  key: 'unitPrice',
                  header: '단가 (원)',
                  align: 'right',
                  render: (item) => <span className="tabular-nums">{formatCurrency(item.unitPrice)}</span>,
                },
                {
                  key: 'subtotal',
                  header: '공급가액 (원)',
                  align: 'right',
                  render: (item) => (
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatCurrency(item.subtotal)}
                    </span>
                  ),
                },
              ]}
            />
            <div className="bg-slate-50 border-t-2 border-slate-300 font-bold py-3 px-4 flex items-center justify-end gap-4">
              <span className="text-slate-600 text-xs">총 발주 금액 (VAT 포함):</span>
              <span className="text-base text-slate-950 font-black tabular-nums">
                {formatCurrency(po.totalAmount)}
              </span>
            </div>
          </div>

          {/* ★ 불변 감사 증빙 보존 박스 (ISO 9001 공급자 선정 증빙) */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>사내 감사 및 ISO 9001(공급자 관리) 불변 증빙 기록</span>
            </div>

            <div className="text-xs space-y-2 text-slate-700">
              <div>
                <strong className="text-slate-900">1. 부서별 구매 사유 (Justification):</strong>
                <p className="mt-0.5 text-slate-600 bg-white p-2 rounded-lg border border-slate-200">
                  {po.justificationSummary}
                </p>
              </div>

              <div>
                <strong className="text-slate-900">2. 계약 방식 및 선정 근거 (Rationale):</strong>
                <p className="mt-0.5 text-slate-600 bg-white p-2 rounded-lg border border-slate-200">
                  {po.contractRationaleSummary}
                </p>
              </div>
            </div>

            {/* 결재권자 서명란 */}
            <div className="flex items-center justify-end gap-4 pt-2 border-t border-slate-200 text-xs">
              <span className="text-slate-400 font-semibold">전자 결재 승인:</span>
              {po.approverSignatures.map((sig, idx) => (
                <div key={idx} className="flex items-center gap-1.5 bg-white px-3 py-1 rounded-lg border border-slate-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-bold text-slate-800">
                    [{sig.role}] {sig.name}
                  </span>
                  <span className="text-[10px] text-slate-400">{sig.signedAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          </div>
      </div>
    </Modal>
  );
};
