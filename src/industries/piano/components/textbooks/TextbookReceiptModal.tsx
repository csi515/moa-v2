import React from 'react';
import type { TextbookSale, TextbookPayment } from '@/capabilities/commerce/textbookTypes';
import { useApp } from '@/context/AppContext';
import { Printer } from 'lucide-react';
import { formatIssuerLabel } from '@/shared/utils/formatIssuerLabel';
import { Modal, Button, StandardDataTable } from '@/shared/components';
import { formatCurrency } from '@/utils/formatters';

interface TextbookReceiptModalProps {
  sale: TextbookSale;
  payment?: TextbookPayment;
  onClose: () => void;
}

export const TextbookReceiptModal: React.FC<TextbookReceiptModalProps> = ({
  sale,
  payment,
  onClose
}) => {
  const { academySettings } = useApp() as any;

  const handlePrint = () => {
    window.print();
  };

  const receiptNo = payment?.receiptNumber || `RCP-TB-${sale.id.replace('ts-', '')}`;
  const receiptDate = payment?.paymentDate || sale.saleDate;
  const paymentMethodLabel: Record<string, string> = {
    card: '신용/체크카드',
    transfer: '계좌이체',
    cash: '현금',
    other: '기타'
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="교재비 납부 영수증"
      description={`영수증 번호: ${receiptNo}`}
      maxWidth="lg"
      headerActions={
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={handlePrint}
          className="no-print text-xs font-medium rounded-lg gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          인쇄 / PDF
        </Button>
      }
      footer={
        <div className="flex justify-end w-full no-print">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-medium rounded-lg"
          >
            닫기
          </Button>
        </div>
      }
    >
        {/* Printable Receipt Body */}
        <div className="p-6 space-y-6 text-slate-700 printable-area">
          {/* Academy Info Header */}
          <div className="text-center pb-4 border-b-2 border-slate-800">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {academySettings.name || '하모니 피아노 음악학원'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">교재비 수납 영수증 (간이)</p>
          </div>

          {/* Meta Info Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <div>
              <span className="text-slate-400">발행일자:</span>{' '}
              <span className="font-medium text-slate-700">{receiptDate}</span>
            </div>
            <div>
              <span className="text-slate-400">영수증 번호:</span>{' '}
              <span className="font-medium text-slate-700">{receiptNo}</span>
            </div>
            <div>
              <span className="text-slate-400">학생명:</span>{' '}
              <span className="font-bold text-slate-900">{sale.studentName}</span>
            </div>
            <div>
              <span className="text-slate-400">학부모:</span>{' '}
              <span className="font-medium text-slate-700">{sale.parentName || '학부모'} ({sale.parentPhone || '-'})</span>
            </div>
            <div>
              <span className="text-slate-400">담당 선생님:</span>{' '}
              <span className="font-medium text-slate-700">{sale.teacherName || '담당 선생님'}</span>
            </div>
            <div>
              <span className="text-slate-400">결제 방법:</span>{' '}
              <span className="font-medium text-slate-700">
                {paymentMethodLabel[payment?.paymentMethod || sale.paymentMethod || 'card'] || '신용카드'}
              </span>
            </div>
          </div>

          {/* Items Table */}
          <StandardDataTable
            data={[sale]}
            keyExtractor={(s) => s.id}
            density="compact"
            columns={[
              {
                key: 'title',
                header: '품목 (교재명)',
                render: (s) => (
                  <div>
                    <p className="font-medium text-slate-900">{s.textbookTitle}</p>
                    <p className="text-[11px] text-slate-400">판매일: {s.saleDate}</p>
                  </div>
                ),
              },
              {
                key: 'quantity',
                header: '수량',
                align: 'center',
                className: 'text-slate-700 tabular-nums',
                render: (s) => `${s.quantity}권`,
              },
              {
                key: 'unitPrice',
                header: '단가',
                align: 'right',
                className: 'text-slate-700 tabular-nums',
                render: (s) => formatCurrency(s.unitPrice),
              },
              {
                key: 'discount',
                header: '할인',
                align: 'right',
                className: 'text-slate-500 tabular-nums',
                render: (s) => (s.discount > 0 ? `-${formatCurrency(s.discount)}` : '-'),
              },
              {
                key: 'totalAmount',
                header: '합계',
                align: 'right',
                className: 'font-bold text-slate-900 tabular-nums',
                render: (s) => formatCurrency(s.totalAmount),
              },
            ]}
          />

          {/* Payment Breakdown Calculation */}
          <div className="bg-slate-50 p-4 rounded-xl space-y-2 text-xs border border-slate-100 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>교재 총 판매금액</span>
              <span className="font-medium">{formatCurrency(sale.totalAmount)}</span>
            </div>
            {payment && (
              <div className="flex justify-between text-slate-800 font-semibold">
                <span>금회 납부 금액</span>
                <span>{formatCurrency(payment.amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>총 누적 수납액</span>
              <span className="font-medium text-emerald-600">{formatCurrency(sale.paidAmount)}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
              <span className="font-bold text-slate-800 text-sm">미납 잔액</span>
              <span className={`text-base font-black ${sale.unpaidAmount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                {formatCurrency(sale.unpaidAmount)}
              </span>
            </div>
          </div>

          {/* Academy Stamp & Verification */}
          <div className="pt-2 text-center text-xs text-slate-500 space-y-1">
            <p>위 금액을 정히 영수(청구)합니다.</p>
            <div className="inline-flex items-center justify-center gap-2">
              <p className="font-medium text-slate-700 whitespace-nowrap">
                {formatIssuerLabel({
                  organizationName: academySettings?.name || '학원',
                  representative:
                    academySettings?.representative || academySettings?.directorName || '',
                })}
              </p>
              {academySettings?.sealUrl || academySettings?.stampImageUrl ? (
                <img
                  src={academySettings.sealUrl || academySettings.stampImageUrl}
                  alt="직인"
                  className="w-12 h-12 object-contain"
                />
              ) : (
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full border-2 border-rose-600 text-rose-600 font-black text-[10px]">
                  (인)
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              사업자등록번호: {academySettings.businessNumber || '214-88-99432'} | 전화: {academySettings.phone || '02-588-7723'}
            </p>
          </div>
        </div>
    </Modal>
  );
};
