import React, { useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  X,
  User,
  ArrowRightLeft,
  Wrench,
  HelpCircle,
} from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useOpsTable } from '@/hooks/useOpsTable';
import { Button, Input, Modal, StandardDataTable, StatusBadge } from '@/shared/components/ui';
import {
  transitionRentalStatus,
  type EquipmentItem,
  type RentalStatus,
  type RentalAction,
} from '../domain/rentalEquipmentEngine';

type RentalRow = {
  id: string;
  name: string;
  asset_tag: string;
  status: RentalStatus;
  current_renter_id?: string | null;
  rented_at?: string | null;
  due_at?: string | null;
  damage_note?: string | null;
  department_id?: string | null;
};

function toItem(row: RentalRow): EquipmentItem {
  return {
    id: row.id,
    name: row.name,
    assetTag: row.asset_tag,
    status: row.status,
    currentRenterId: row.current_renter_id ?? undefined,
    rentedAt: row.rented_at ?? undefined,
    dueAt: row.due_at ?? undefined,
    damageNote: row.damage_note ?? undefined,
  };
}

function toRow(item: EquipmentItem): Omit<RentalRow, 'id'> & { id?: string } {
  return {
    id: item.id,
    name: item.name,
    asset_tag: item.assetTag,
    status: item.status,
    current_renter_id: item.currentRenterId ?? null,
    rented_at: item.rentedAt ?? null,
    due_at: item.dueAt ?? null,
    damage_note: item.damageNote ?? null,
    department_id: null,
  };
}

export const RentalEquipmentManagementView: React.FC = () => {
  const { rows, loading, error, create, update } = useOpsTable<RentalRow>('rental_equipments');
  const items = useMemo(() => rows.map(toItem), [rows]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [rentModalItem, setRentModalItem] = useState<EquipmentItem | null>(null);

  const handleAction = (item: EquipmentItem, action: RentalAction, payload?: { note?: string }) => {
    const res = transitionRentalStatus(item, action, payload);
    if (!res.success) {
      showToast(res.error || '상태 변경에 실패했습니다.', 'warning');
      return;
    }
    void update(item.id, toRow(res.nextItem)).then(() => {
      showToast(`'${item.name}' 상태가 변경되었습니다.`, 'success');
    }).catch((cause) => {
      showToast.error(cause, '저장 실패');
    });
  };

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      const matchSearch =
        !searchTerm.trim() ||
        i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        i.assetTag.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (i.currentRenterId && i.currentRenterId.includes(searchTerm));
      const matchStatus = statusFilter === 'ALL' || i.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [items, searchTerm, statusFilter]);

  const countByStatus = useMemo(() => {
    return {
      AVAILABLE: items.filter((i) => i.status === 'AVAILABLE').length,
      RENTED: items.filter((i) => i.status === 'RENTED').length,
      DAMAGED: items.filter((i) => i.status === 'DAMAGED').length,
    };
  }, [items]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pt-2 pb-12">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-cyan-50 text-cyan-700 rounded-full text-xs font-semibold mb-1.5">
            <Package className="w-3.5 h-3.5" />
            <span>비품·장비 대여 관리</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">장비·물품 대여함</h1>
          <p className="text-xs text-slate-500 mt-1">
            골프채, 촬영 장비, 볼링화, 보드게임, 렌탈 물품의 대여/반납 및 파손을 실시간 관리합니다.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setIsNewModalOpen(true)}
        >
          <Plus className="w-4 h-4" />
          <span>신규 대여 비품 등록</span>
        </Button>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-400">대여 가능</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{countByStatus.AVAILABLE}개</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-400">현재 대여 중</p>
          <p className="text-2xl font-black text-cyan-600 mt-1">{countByStatus.RENTED}개</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-400">수리·점검 필요</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{countByStatus.DAMAGED}개</p>
        </div>
      </div>

      {/* 필터 및 검색 바 */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-sm w-full">
          <Input
            type="text"
            inputSize="sm"
            leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="비품명, 관리번호(바코드), 대여자 검색"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['ALL', 'AVAILABLE', 'RENTED', 'DAMAGED'].map((st) => (
            <Button
              key={st}
              type="button"
              variant={statusFilter === st ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setStatusFilter(st)}
            >
              {st === 'ALL'
                ? '전체'
                : st === 'AVAILABLE'
                ? '대여가능'
                : st === 'RENTED'
                ? '대여중'
                : '파손/점검'}
            </Button>
          ))}
        </div>
      </div>

      {/* 비품 목록 테이블 */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <StandardDataTable
          data={filteredItems}
          keyExtractor={(item) => item.id}
          emptyTitle="등록된 비품이 없습니다"
          columns={[
            {
              key: 'assetTag',
              header: '관리 번호',
              render: (item) => (
                <span className="font-mono font-bold text-slate-700 whitespace-nowrap">{item.assetTag}</span>
              ),
            },
            {
              key: 'name',
              header: '비품 / 장비명',
              render: (item) => (
                <div>
                  <span className="font-extrabold text-slate-900">{item.name}</span>
                  {item.damageNote && (
                    <p className="text-[11px] font-normal text-rose-500 mt-0.5">
                      ⚠️ {item.damageNote}
                    </p>
                  )}
                </div>
              ),
            },
            {
              key: 'status',
              header: '상태',
              render: (item) => (
                <StatusBadge
                  status={item.status === 'AVAILABLE' ? 'success' : item.status === 'RENTED' ? 'info' : 'danger'}
                  size="sm"
                >
                  {item.status === 'AVAILABLE'
                    ? '대여 가능'
                    : item.status === 'RENTED'
                    ? '대여 중'
                    : item.status === 'DAMAGED'
                    ? '파손 / 수리 중'
                    : '분실'}
                </StatusBadge>
              ),
            },
            {
              key: 'renter',
              header: '대여자 / 반납 예정',
              render: (item) =>
                item.status === 'RENTED' ? (
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800 block">{item.currentRenterId}</span>
                    {item.dueAt && (
                      <span className="text-[11px] text-slate-400">
                        반납 예정: {new Date(item.dueAt).toLocaleDateString('ko-KR')}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-slate-400">-</span>
                ),
            },
            {
              key: 'actions',
              header: '대여 관리 액션',
              align: 'right',
              render: (item) => (
                <div className="inline-flex items-center gap-1.5">
                  {item.status === 'AVAILABLE' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setRentModalItem(item)}
                    >
                      대여 등록
                    </Button>
                  )}

                  {item.status === 'RENTED' && (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAction(item, 'RETURN')}
                      >
                        반납 완료
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          handleAction(item, 'REPORT_DAMAGE', { note: '장비 파손 접수' });
                          showToast('장비 파손이 접수되었습니다.', 'warning');
                        }}
                      >
                        파손
                      </Button>
                    </>
                  )}

                  {item.status === 'DAMAGED' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAction(item, 'REPAIR_OR_RESTOCK')}
                    >
                      <Wrench className="w-3 h-3" />
                      수리 완료 (입고)
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* 대여 모달 */}
      {rentModalItem && (
        <RentActionModal
          item={rentModalItem}
          onClose={() => setRentModalItem(null)}
          onConfirm={(renterId, dueDays) => {
            const dueAt = new Date(Date.now() + dueDays * 24 * 3600 * 1000).toISOString();
            const res = transitionRentalStatus(rentModalItem, 'RENT', {
              renterId,
              dueAt,
            });
            if (res.success) {
              void update(rentModalItem.id, toRow(res.nextItem)).then(() => {
              showToast(`'${rentModalItem.name}' 대여가 완료되었습니다.`, 'success');
              });
            }
            setRentModalItem(null);
          }}
        />
      )}

      {/* 신규 등록 모달 */}
      {isNewModalOpen && (
        <NewEquipmentModal
          onClose={() => setIsNewModalOpen(false)}
          onCreated={(newItem) => {
            void create(toRow(newItem)).then(() => {
              setIsNewModalOpen(false);
            showToast(`'${newItem.name}' 비품이 등록되었습니다.`, 'success');
            }).catch((cause) => {
              showToast.error(cause, '등록 실패');
            });
          }}
        />
      )}
    </div>
  );
};

const RentActionModal: React.FC<{
  item: EquipmentItem;
  onClose: () => void;
  onConfirm: (renterId: string, dueDays: number) => void;
}> = ({ item, onClose, onConfirm }) => {
  const [renterName, setRenterName] = useState('');
  const [dueDays, setDueDays] = useState('1');

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="비품 대여 처리"
      description={`대여 품목: ${item.name}`}
      maxWidth="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              if (!renterName.trim()) {
                showToast('대여자 이름을 입력하세요.', 'warning');
                return;
              }
              onConfirm(renterName.trim(), Number(dueDays) || 1);
            }}
          >
            대여 확정
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">대여자 성명 / 회원명</label>
          <Input
            type="text"
            inputSize="sm"
            value={renterName}
            onChange={(e) => setRenterName(e.target.value)}
            placeholder="예: 홍길동"
            autoFocus
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">대여 기간 (일)</label>
          <select
            value={dueDays}
            onChange={(e) => setDueDays(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
          >
            <option value="1">당일 / 1일</option>
            <option value="2">2일</option>
            <option value="3">3일</option>
            <option value="7">1주일 (7일)</option>
            <option value="14">2주일 (14일)</option>
          </select>
        </div>
      </div>
    </Modal>
  );
};

const NewEquipmentModal: React.FC<{
  onClose: () => void;
  onCreated: (item: EquipmentItem) => void;
}> = ({ onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [assetTag, setAssetTag] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newItem: EquipmentItem = {
      id: crypto.randomUUID(),
      name: name.trim(),
      assetTag: assetTag.trim() || `EQ-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'AVAILABLE',
    };
    onCreated(newItem);
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="신규 대여 비품 등록"
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">비품 / 장비명</label>
          <Input
            type="text"
            inputSize="sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 니콘 D850 바디 단품"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">관리번호 (자산태그)</label>
          <Input
            type="text"
            inputSize="sm"
            value={assetTag}
            onChange={(e) => setAssetTag(e.target.value)}
            placeholder="예: CAM-BODY-01 (비워두면 자동 생성)"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" variant="primary" size="sm">
            비품 등록
          </Button>
        </div>
      </form>
    </Modal>
  );
};
