import React, { useState, useMemo } from 'react';
import {
  Calculator,
  Calendar,
  Search,
  DollarSign,
  Users,
  FileCheck2,
  FileSignature,
  Printer,
  ChevronDown,
  ArrowUpRight,
  ShieldAlert,
  Percent,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Download,
} from 'lucide-react';
import {
  calculateCourseRevenueShare,
  formatKoreanWon,
  type CourseRevenueShareItem,
} from '../domain/commissionPayrollEngine';
import {
  InstructorContractModal,
  type InstructorContractData,
} from './InstructorContractModal';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  Button,
  Input,
  StandardDataTable,
  StatusBadge,
} from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

interface CourseSettlementRecord {
  id: string;
  courseId: string;
  courseName: string;
  instructorId: string;
  instructorName: string;
  instructorPhone: string;
  totalEnrolled: number;
  tuitionFeePerPerson: number;
  instructorShareRate: number; // e.g. 0.50
  materialCostPerPerson: number;
  status: 'PENDING' | 'COMPLETED';
}

const DEFAULT_SETTLEMENT_RECORDS: CourseSettlementRecord[] = [
  {
    id: 'cset-1',
    courseId: 'crs-101',
    courseName: '정통 이탈리안 파스타 마스터 클래스',
    instructorId: 'inst-01',
    instructorName: '김민지',
    instructorPhone: '010-8832-1920',
    totalEnrolled: 12,
    tuitionFeePerPerson: 180000,
    instructorShareRate: 0.50, // 50%
    materialCostPerPerson: 30000,
    status: 'COMPLETED',
  },
  {
    id: 'cset-2',
    courseId: 'crs-102',
    courseName: '주말 성인 클래식 발레 & 스트레칭',
    instructorId: 'inst-02',
    instructorName: '이지은',
    instructorPhone: '010-3321-4411',
    totalEnrolled: 15,
    tuitionFeePerPerson: 150000,
    instructorShareRate: 0.60, // 60%
    materialCostPerPerson: 0,
    status: 'COMPLETED',
  },
  {
    id: 'cset-3',
    courseId: 'crs-103',
    courseName: '아크릴 풍경화 & 보태니컬 아트',
    instructorId: 'inst-03',
    instructorName: '박준영',
    instructorPhone: '010-5541-9921',
    totalEnrolled: 10,
    tuitionFeePerPerson: 140000,
    instructorShareRate: 0.55, // 55%
    materialCostPerPerson: 25000,
    status: 'PENDING',
  },
  {
    id: 'cset-4',
    courseId: 'crs-104',
    courseName: '실전 디지털 사진 & 포토샵 리터칭',
    instructorId: 'inst-04',
    instructorName: '최도현',
    instructorPhone: '010-7711-2288',
    totalEnrolled: 8,
    tuitionFeePerPerson: 160000,
    instructorShareRate: 0.50, // 50%
    materialCostPerPerson: 0,
    status: 'PENDING',
  },
];

export const InstructorCommissionSettlementView: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState('2026-10');
  const [records, setRecords] = useState<CourseSettlementRecord[]>(DEFAULT_SETTLEMENT_RECORDS);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL');

  // 위탁계약서 모달 상태
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [targetInstructorForContract, setTargetInstructorForContract] = useState<{
    instructorName: string;
    instructorPhone: string;
    courseName: string;
  } | null>(null);

  // 정산 엔진을 통해 각 레코드별 정밀 계산값 매핑
  const calculatedItems = useMemo(() => {
    return records.map((rec) => {
      const shareResult = calculateCourseRevenueShare({
        courseId: rec.courseId,
        courseName: rec.courseName,
        instructorId: rec.instructorId,
        instructorName: rec.instructorName,
        totalEnrolled: rec.totalEnrolled,
        tuitionFeePerPerson: rec.tuitionFeePerPerson,
        instructorShareRate: rec.instructorShareRate,
        materialCostPerPerson: rec.materialCostPerPerson,
        cardFeeRate: 0.03, // 카드 수수료 3%
        withholdingTax: true, // 3.3% 사업소득세
      });

      return {
        ...rec,
        shareResult,
      };
    });
  }, [records]);

  // 필터링 적용
  const filteredItems = useMemo(() => {
    return calculatedItems.filter((item) => {
      const matchSearch =
        item.courseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.instructorName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [calculatedItems, searchQuery, statusFilter]);

  // 전사 월간 정산 합계 KPI
  const summaryKPI = useMemo(() => {
    let totalEnrolled = 0;
    let totalGrossSales = 0;
    let totalMaterialCost = 0;
    let totalCardFee = 0;
    let totalInstructorNetPayout = 0;
    let totalCenterShare = 0;
    let totalWithholdingTax = 0;

    for (const item of calculatedItems) {
      const r = item.shareResult;
      totalEnrolled += r.totalEnrolled;
      totalGrossSales += r.totalGrossSales;
      totalMaterialCost += r.totalMaterialCostDeduction;
      totalCardFee += r.totalCardFeeDeduction;
      totalInstructorNetPayout += r.instructorNetPayout;
      totalCenterShare += r.centerGrossShare;
      totalWithholdingTax += r.totalWithholdingTax;
    }

    return {
      courseCount: calculatedItems.length,
      totalEnrolled,
      totalGrossSales,
      totalMaterialCost,
      totalCardFee,
      totalInstructorNetPayout,
      totalCenterShare,
      totalWithholdingTax,
    };
  }, [calculatedItems]);

  const handleToggleStatus = (id: string) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: r.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED' } : r
      )
    );
    showToast('정산 상태가 변경되었습니다.', 'info');
  };

  const handleOpenContractModal = (rec?: CourseSettlementRecord) => {
    if (rec) {
      setTargetInstructorForContract({
        instructorName: rec.instructorName,
        instructorPhone: rec.instructorPhone,
        courseName: rec.courseName,
      });
    } else {
      setTargetInstructorForContract(null);
    }
    setContractModalOpen(true);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* 상단 타이틀 및 액션 바 (화면 출력용) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">문화센터 강사료 수강매출 정산 대장</h1>
            <StatusBadge status="info" size="sm" pill>
              RS % &amp; 3.3% 원천징수
            </StatusBadge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            강좌별 수강료 매출 총액, 재료비/카드수수료 차감, 강사 배분율(RS %) 및 사업소득세 자동 산출
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* 정산 월 선택 */}
          <Input
            type="month"
            inputSize="sm"
            leftIcon={<Calendar className="w-3.5 h-3.5" />}
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-36 text-xs font-medium cursor-pointer"
          />

          <Button
            variant="primary"
            size="sm"
            onClick={() => handleOpenContractModal()}
            leftIcon={<FileSignature className="w-4 h-4" />}
          >
            강사 위탁계약 체결
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-4 h-4 text-slate-600" />}
          >
            정산서 인쇄
          </Button>
        </div>
      </div>

      {/* KPI 통계 카드 4종 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">총 수강 인원</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-extrabold text-slate-900">{summaryKPI.totalEnrolled}</span>
            <span className="text-xs text-slate-500">명 ({summaryKPI.courseCount}개 강좌)</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">수강료 총 매출액</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatCurrency(summaryKPI.totalGrossSales)}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm bg-blue-50/30">
          <div className="flex items-center justify-between">
            <span className="text-xs text-blue-800 font-medium">강사 실지급 총액 (세후)</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2">
            <span className="text-2xl font-extrabold text-blue-700 tabular-nums">
              {formatCurrency(summaryKPI.totalInstructorNetPayout)}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            원천징수(3.3%): {formatCurrency(summaryKPI.totalWithholdingTax)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm bg-slate-50/30">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-800 font-medium">센터 귀속 순이익</span>
            <Percent className="w-4 h-4 text-slate-800" />
          </div>
          <div className="mt-2">
            <span className="text-2xl font-extrabold text-slate-700 tabular-nums">
              {formatCurrency(summaryKPI.totalCenterShare)}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            재료비 공제: {formatCurrency(summaryKPI.totalMaterialCost)}
          </div>
        </div>
      </div>

      {/* 검색 및 필터 바 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 print:hidden">
        <div className="w-full sm:w-72">
          <Input
            type="text"
            inputSize="sm"
            leftIcon={<Search className="w-4 h-4" />}
            placeholder="강좌명, 강사명 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={searchQuery ? () => setSearchQuery('') : undefined}
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 gap-1">
            <Button
              variant={statusFilter === 'ALL' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter('ALL')}
            >
              전체 ({calculatedItems.length})
            </Button>
            <Button
              variant={statusFilter === 'PENDING' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter('PENDING')}
              className={statusFilter === 'PENDING' ? 'text-amber-600' : ''}
            >
              지급대기
            </Button>
            <Button
              variant={statusFilter === 'COMPLETED' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter('COMPLETED')}
              className={statusFilter === 'COMPLETED' ? 'text-emerald-600' : ''}
            >
              정산완료
            </Button>
          </div>
        </div>
      </div>

      {/* 인쇄 전용 헤더 */}
      <div className="hidden print:block text-center pb-4 border-b">
        <h2 className="text-2xl font-bold text-slate-900">{selectedMonth} 문화센터 강사료 정산 명세서</h2>
        <p className="text-xs text-slate-600 mt-1">
          작성일시: {new Date().toLocaleDateString('ko-KR')} | 총 강좌: {filteredItems.length}건
        </p>
      </div>

      {/* 강좌별 정산 대장 테이블 */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <StandardDataTable
          data={filteredItems}
          keyExtractor={(item) => item.id}
          density="compact"
          columns={[
            {
              key: 'course',
              header: '강좌명 / 강사',
              render: (item) => (
                <div>
                  <div className="font-semibold text-slate-900">{item.courseName}</div>
                  <div className="text-slate-500 text-[11px] flex items-center gap-1 mt-0.5">
                    <span>강사: {item.instructorName}</span>
                    <span className="text-slate-300">|</span>
                    <span>{item.instructorPhone}</span>
                  </div>
                </div>
              ),
            },
            {
              key: 'enrolled',
              header: '회원/고객',
              align: 'center',
              render: (item) => (
                <div>
                  <span className="font-semibold text-slate-800 tabular-nums">{item.shareResult.totalEnrolled}명</span>
                  <div className="text-[10px] text-slate-400 tabular-nums">
                    {formatCurrency(item.shareResult.tuitionFeePerPerson)}
                  </div>
                </div>
              ),
            },
            {
              key: 'grossSales',
              header: '총 매출',
              align: 'right',
              render: (item) => (
                <span className="font-medium text-slate-900 tabular-nums">
                  {formatCurrency(item.shareResult.totalGrossSales)}
                </span>
              ),
            },
            {
              key: 'deductions',
              header: '공제(재료+카드)',
              align: 'right',
              render: (item) => {
                const r = item.shareResult;
                return (
                  <div className="text-red-500 text-[11px] tabular-nums">
                    -{formatCurrency(r.totalMaterialCostDeduction + r.totalCardFeeDeduction)}
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      (재료 {formatCurrency(r.totalMaterialCostDeduction)} + 카드 {formatCurrency(r.totalCardFeeDeduction)})
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'netRevenueToShare',
              header: '순배분 대상',
              align: 'right',
              render: (item) => (
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatCurrency(item.shareResult.netRevenueToShare)}
                </span>
              ),
            },
            {
              key: 'rsRate',
              header: 'RS 요율',
              align: 'center',
              render: (item) => (
                <StatusBadge status="info" size="sm">
                  {Math.round(item.shareResult.instructorShareRate * 100)}%
                </StatusBadge>
              ),
            },
            {
              key: 'instructorGrossPay',
              header: '강사 배분(세전)',
              align: 'right',
              render: (item) => (
                <span className="text-slate-700 tabular-nums">
                  {formatCurrency(item.shareResult.instructorGrossPay)}
                </span>
              ),
            },
            {
              key: 'withholdingTax',
              header: '원천징수(3.3%)',
              align: 'right',
              render: (item) => {
                const r = item.shareResult;
                return (
                  <div className="text-slate-500 text-[11px] tabular-nums">
                    -{formatCurrency(r.totalWithholdingTax)}
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      (소득 {formatCurrency(r.incomeTax)} / 지방 {formatCurrency(r.localIncomeTax)})
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'instructorNetPayout',
              header: '강사 실수령액',
              align: 'right',
              render: (item) => (
                <span className="font-extrabold text-blue-600 tabular-nums">
                  {formatCurrency(item.shareResult.instructorNetPayout)}
                </span>
              ),
            },
            {
              key: 'centerGrossShare',
              header: '센터 귀속',
              align: 'right',
              render: (item) => (
                <span className="font-semibold text-slate-700 tabular-nums">
                  {formatCurrency(item.shareResult.centerGrossShare)}
                </span>
              ),
            },
            {
              key: 'status',
              header: '상태',
              align: 'center',
              render: (item) => {
                const isCompleted = item.status === 'COMPLETED';
                return (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleStatus(item.id)}
                    className="print:hidden p-0 hover:bg-transparent"
                  >
                    <StatusBadge status={isCompleted ? 'success' : 'warning'} size="sm">
                      {isCompleted ? '정산완료' : '지급대기'}
                    </StatusBadge>
                  </Button>
                );
              },
            },
            {
              key: 'contract',
              header: '계약/조치',
              align: 'center',
              render: (item) => (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenContractModal(item)}
                  className="print:hidden"
                >
                  위탁계약서
                </Button>
              ),
            },
          ]}
        />
      </div>

      {/* 위탁 계약 체결 모달 연동 */}
      {contractModalOpen && (
        <InstructorContractModal
          isOpen={contractModalOpen}
          onClose={() => setContractModalOpen(false)}
          initialInstructorName={targetInstructorForContract?.instructorName}
          initialInstructorPhone={targetInstructorForContract?.instructorPhone}
          initialCourseName={targetInstructorForContract?.courseName}
        />
      )}
    </div>
  );
};
