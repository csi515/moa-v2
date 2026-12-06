import React, { useState } from 'react';
import {
  PieChart,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  Calendar,
  AlertCircle,
  HelpCircle,
  Scissors,
} from 'lucide-react';
import {
  SoldPackageContract,
  calculatePackageRealization,
  consumePackageUnits,
  calculatePackageCancellationRefund,
  summarizeStoreLiabilityPortfolio,
} from '../domain/packageSplitBillingEngine';
import { Modal, Button } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

export function PackageSplitBillingManagementView() {
  const [packages, setPackages] = useState<SoldPackageContract[]>([
    {
      id: 'pkg_sample_1',
      customerName: '최우식',
      packageName: '헬스 3개월 + 1:1 PT 10회 콤보',
      totalPackagePrice: 1000000,
      soldAt: '2026-09-15T00:00:00Z',
      status: 'active',
      subItems: [
        {
          id: 'sub_1',
          name: '헬스장 3개월 정기권',
          type: 'period_days',
          allocatedPrice: 300000,
          totalUnits: 90,
          consumedUnits: 30,
        },
        {
          id: 'sub_2',
          name: '1:1 PT 10회',
          type: 'session',
          allocatedPrice: 700000,
          totalUnits: 10,
          consumedUnits: 4,
        },
      ],
    },
    {
      id: 'pkg_sample_2',
      customerName: '김다미',
      packageName: '피부 에스테틱 5회 코스 + 홈케어 세트',
      totalPackagePrice: 600000,
      soldAt: '2026-10-01T00:00:00Z',
      status: 'active',
      subItems: [
        {
          id: 'sub_3',
          name: '리프팅 관리 5회',
          type: 'session',
          allocatedPrice: 450000,
          totalUnits: 5,
          consumedUnits: 2,
        },
        {
          id: 'sub_4',
          name: '에스테틱 화장품 키트',
          type: 'session',
          allocatedPrice: 150000,
          totalUnits: 1,
          consumedUnits: 1, // 수령 즉시 실현
        },
      ],
    },
  ]);

  const [refundTargetPkg, setRefundTargetPkg] = useState<SoldPackageContract | null>(null);

  const portfolioSummary = summarizeStoreLiabilityPortfolio(packages);

  const handleConsume = (pkgId: string, subId: string) => {
    setPackages((prev) =>
      prev.map((pkg) => (pkg.id === pkgId ? consumePackageUnits(pkg, subId, 1) : pkg))
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* 헤더 */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-slate-800" />
            복합 패키지 분할 매출 귀속 & 선수금 부채 관리
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            결합 상품 일시불 결제액을 전액 매출로 잡지 않고 선수금 부채로 보관하여 흑자도산 위험을 방어합니다.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-800 rounded-2xl text-xs font-bold border border-amber-200">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          세무/회계 왜곡 및 매출 과대계상 방지
        </div>
      </div>

      {/* 포트폴리오 요약 카드 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-medium text-slate-500">패키지 총 판매 결제액</div>
          <div className="text-2xl font-black text-slate-800 mt-1 tabular-nums">
            {(portfolioSummary.totalSoldVolume / 10000).toLocaleString()}<span className="text-xs font-semibold text-slate-400">만 원</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">총 {packages.length}건 패키지 계약</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-medium text-slate-500">현재 선수금 부채 잔액</div>
          <div className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            {(portfolioSummary.totalCurrentUnearnedLiability / 10000).toLocaleString()}<span className="text-xs font-semibold text-slate-400">만 원</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">미제공 서비스 의무 부채</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-medium text-slate-500">실현된 누적 당월 매출</div>
          <div className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
            {(portfolioSummary.totalCumulativeRecognizedRevenue / 10000).toLocaleString()}<span className="text-xs font-semibold text-slate-400">만 원</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">이용 소진에 따른 전입액</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs font-medium text-slate-500">전체 매출 실현율</div>
          <div className="text-2xl font-black text-slate-800 mt-1">
            {portfolioSummary.overallRealizationRatePercent}<span className="text-xs font-semibold text-slate-400">%</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">소진 진행 지수</div>
        </div>
      </div>

      {/* 패키지별 분할 귀속 상세 목록 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">회원별 복합 패키지 소진 및 매출 귀속 현황</h2>
          <span className="text-xs text-slate-400">총 {packages.length}개 계약</span>
        </div>

        <div className="divide-y divide-slate-100">
          {packages.map((pkg) => {
            const realization = calculatePackageRealization(pkg);

            return (
              <div key={pkg.id} className="p-5 space-y-4 hover:bg-slate-50/50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-800 text-sm">{pkg.customerName} 회원</span>
                      <span className="text-xs font-bold text-slate-700 bg-slate-50 px-2.5 py-0.5 rounded-full">
                        {pkg.packageName}
                      </span>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        (결제: {formatCurrency(pkg.totalPackagePrice)})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      결제일: {pkg.soldAt.slice(0, 10)} · 현재 실현 매출: <strong className="text-emerald-600">{formatCurrency(realization.totalRecognizedRevenue)}</strong> · 남은 선수금: <strong className="text-rose-600">{formatCurrency(realization.remainingUnearnedLiability)}</strong>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRefundTargetPkg(pkg)}
                    className="rounded-xl text-xs font-bold gap-1 self-start sm:self-center"
                  >
                    <Scissors className="w-3.5 h-3.5" /> 중도 해지 환불금 산출
                  </Button>
                </div>

                {/* 하위 항목별 분할 소진 상태 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {pkg.subItems.map((item) => {
                    const percent = Math.round((item.consumedUnits / item.totalUnits) * 100);
                    const unitPrice = Math.round(item.allocatedPrice / item.totalUnits);

                    return (
                      <div
                        key={item.id}
                        className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-100 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-slate-800">{item.name}</strong>
                          <span className="text-slate-500 font-mono">
                            {item.consumedUnits} / {item.totalUnits} {item.type === 'session' ? '회' : '일'} ({percent}%)
                          </span>
                        </div>

                        {/* 진행 바 */}
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-slate-900 h-full rounded-full transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 tabular-nums">
                          <span>배분금: {formatCurrency(item.allocatedPrice)} (회당 {formatCurrency(unitPrice)})</span>
                          {item.type === 'session' && item.consumedUnits < item.totalUnits && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => handleConsume(pkg.id, item.id)}
                              className="min-h-0 h-auto px-2 py-0.5 rounded-lg text-[11px] font-bold shadow-2xs"
                            >
                              +1회 이용 차감
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 중도 해지 환불금 산출 모달 */}
      <Modal
        isOpen={Boolean(refundTargetPkg)}
        onClose={() => setRefundTargetPkg(null)}
        title="공정위 기준 중도 해지 정산서"
        maxWidth="md"
        footer={
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={() => setRefundTargetPkg(null)}
            className="w-full rounded-xl text-xs font-bold"
          >
            닫기
          </Button>
        }
      >
        {refundTargetPkg && (() => {
          const refund = calculatePackageCancellationRefund(refundTargetPkg);
          return (
            <div className="p-6 space-y-3 text-xs tabular-nums">
              <div className="bg-slate-50 p-3.5 rounded-2xl space-y-2 text-slate-600">
                <div className="flex justify-between">
                  <span>계약 패키지</span>
                  <strong className="text-slate-800">{refundTargetPkg.packageName}</strong>
                </div>
                <div className="flex justify-between">
                  <span>일시불 결제총액</span>
                  <span className="font-bold">{formatCurrency(refund.totalPaid)}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>현재까지 실현된 이용 매출</span>
                  <span className="font-bold">- {formatCurrency(refund.recognizedRevenue)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-800">
                  <span>미실현 선수금 잔액</span>
                  <span>{formatCurrency(refund.unearnedLiability)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>법정 위약금 (총액의 10%)</span>
                  <span className="font-bold">- {formatCurrency(refund.penaltyFee)}</span>
                </div>
              </div>

              <div className="bg-rose-50/70 p-4 rounded-2xl border border-rose-100 flex items-center justify-between">
                <div>
                  <div className="text-xs text-rose-800 font-bold">최종 환불 지급 기준액</div>
                  <div className="text-[11px] text-slate-500">선수금 잔액 - 위약금 10%</div>
                </div>
                <div className="text-xl font-black text-rose-600 tabular-nums">
                  {formatCurrency(refund.refundAmount)}
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
