import React, { useEffect, useState, useMemo } from 'react';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { CanAccess, useTable } from '@refinedev/core';
import {
  Users,
  Shield,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  UserX,
  UserPlus,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  X,
  KeyRound,
} from 'lucide-react';
import { StaffInviteQrModal } from '@/components/staff/StaffInviteQrModal';
import { StandardDataTable, type StandardColumn, Modal, Button, Input, PageListSkeleton, EmptyState } from '@/shared/components';
import type { TenantRoleRecord } from '@/pages/settings/RolesPage';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useAuthorization } from '@/hooks/useAuthorization';
import {
  listDynamicRoles,
  listRoleMembers,
  assignOrganizationRole,
  grantMemberFeaturePermission,
  type DynamicMemberRow,
  type DynamicRoleRow,
} from '@/core/organizations/services/dynamicRoleService';
import { OwnershipTransferCard } from '@/pages/settings/OwnershipTransferCard';
import { listAuditLogs } from '@/core/audit';
import type { AuditLog } from '@/core/audit/types';
import { StorageService } from '@/services/storage';
import { canManageRoles } from '@/domain/permissions';
import { listEnabledPermissionLabels } from '@/domain/permissionCatalog';
import { resolveActiveCapabilityIds } from '@/domain/permissionVisibility';

function formatAuditAction(action: string): string {
  if (action === 'ROLE_ASSIGNED') return '직급 부여';
  if (action === 'ROLE_REVOKED') return '권한 회수';
  return action;
}

export interface MemberListProps {
  /** 상위 Hub(RetailStaffHubView 등)가 이미 PageHeader를 렌더할 때 중복 제목 생략 */
  hideHeader?: boolean;
}

export function MemberList({ hideHeader = false }: MemberListProps = {}): React.JSX.Element {
  const { currentOrganization, activeCapabilities, hiddenCapabilities } = useOrganization();
  const { role: callerRole } = useAuthorization();
  const orgId = currentOrganization?.id ?? '';
  const scopedCapIds = useMemo(
    () => resolveActiveCapabilityIds(activeCapabilities, hiddenCapabilities),
    [activeCapabilities, hiddenCapabilities]
  );

  const [members, setMembers] = useState<DynamicMemberRow[]>([]);
  const [roles, setRoles] = useState<DynamicRoleRow[]>([]);
  const [loading, setLoading] = useState(Boolean(orgId));
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedPermMemberIds, setExpandedPermMemberIds] = useState<Set<string>>(new Set());
  const [roleAuditLogs, setRoleAuditLogs] = useState<AuditLog[]>([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { tableQuery: tenantRolesQuery } = useTable<TenantRoleRecord>({
    resource: 'tenant_roles',
    meta: { schema: 'core' },
    filters: {
      permanent: orgId ? [{ field: 'tenant_id', operator: 'eq', value: orgId }] : [],
    },
    sorters: {
      initial: [{ field: 'rank_order', order: 'asc' }],
    },
    queryOptions: {
      enabled: Boolean(orgId),
    },
  });
  const inviteRoles = tenantRolesQuery?.data?.data ?? [];

  // 직급 부여/변경 모달 상태
  const [assignTarget, setAssignTarget] = useState<DynamicMemberRow | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [assignReason, setAssignReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // 권한 회수(강등) 컨펌 모달 상태
  const [revokeTarget, setRevokeTarget] = useState<DynamicMemberRow | null>(null);

  // 직무 기능 권한 토글 모달 상태
  const [featureTarget, setFeatureTarget] = useState<DynamicMemberRow | null>(null);
  const [featureSavingKey, setFeatureSavingKey] = useState<string | null>(null);

  const FEATURE_ASSIGNMENT_OPTIONS = [
    { key: 'resources:manage', label: '공용자원/총무 담당', desc: '회의실·업무차량 자원 등록 및 승인' },
    { key: 'volunteer:manage', label: '봉사활동 담당', desc: '봉사 프로그램 개설 및 신청자 확정' },
    { key: 'grievances_manage', label: '노경 건의함 담당', desc: '고충 건의함 열람 및 답변 등록' },
    { key: 'shuttle:manage', label: '통근 셔틀 담당', desc: '셔틀 노선 및 배차 스케줄 관리' },
    { key: 'office_supply_request:manage', label: '사무 소모품 담당', desc: '소모품 신청 검토 및 재고 불출' },
    { key: 'meal_survey:manage', label: '식수인원 조사 담당', desc: '식사 슬롯·식수 현황 관리' },
    { key: 'safety:manage', label: '현장 안전/SOP 담당', desc: '위험성평가 및 작업표준 관리' },
  ] as const;

  const activeUser = StorageService.getActiveUser();
  const canViewRoleAudit =
    callerRole === 'owner' || canManageRoles(activeUser);

  async function loadData() {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    try {
      const [fetchedRoles, fetchedMembers] = await Promise.all([
        listDynamicRoles(orgId),
        listRoleMembers(orgId),
      ]);
      setRoles(fetchedRoles);
      setMembers(fetchedMembers);

      if (canViewRoleAudit) {
        try {
          const logs = await listAuditLogs({
            organizationId: orgId,
            entityType: 'permissions',
            limit: 20,
          });
          setRoleAuditLogs(
            logs.filter(
              (log) =>
                log.action === 'ROLE_ASSIGNED' ||
                log.action === 'ROLE_REVOKED' ||
                log.action === 'role_changed' ||
                log.action === 'granted' ||
                log.action === 'revoked'
            )
          );
        } catch {
          setRoleAuditLogs([]);
        }
      } else {
        setRoleAuditLogs([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '데이터 조회 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [orgId]);

  const filteredMembers = useMemo(() => {
    if (!search.trim()) return members;
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const idMatch = m.user_id.toLowerCase().includes(q);
      const emailMatch = m.email?.toLowerCase().includes(q);
      const nameMatch = m.name?.toLowerCase().includes(q);
      const roleName = roles.find((r) => r.id === m.organization_role_id)?.name.toLowerCase() ?? '';
      return idMatch || emailMatch || nameMatch || roleName.includes(q);
    });
  }, [members, roles, search]);

  async function handleAssignRole() {
    if (!assignTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await assignOrganizationRole(
        assignTarget.id,
        selectedRoleId || null,
        assignReason.trim() || '총무/운영 위임 관리자 직급 부여'
      );
      setSuccessMessage(`${assignTarget.name || assignTarget.user_id.slice(0, 8)} 님의 직급이 성공적으로 부여되었습니다.`);
      setAssignTarget(null);
      setSelectedRoleId('');
      setAssignReason('');
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '직급 부여 처리에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevokeRole() {
    if (!revokeTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await assignOrganizationRole(
        revokeTarget.id,
        null,
        '권한 회수 (기본 사원으로 강등 및 세션 즉시 만료)'
      );
      setSuccessMessage(`${revokeTarget.name || revokeTarget.user_id.slice(0, 8)} 님의 권한이 회수되었으며 세션이 즉시 만료되었습니다.`);
      setRevokeTarget(null);
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '권한 회수 처리에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const getMemberDisplayName = (member: DynamicMemberRow): string => {
    if (member.name?.trim()) return member.name.trim();
    if (activeUser?.id === member.user_id && activeUser?.name?.trim()) {
      return activeUser.name.trim();
    }
    if (member.email?.trim()) return member.email.trim();
    if (activeUser?.id === member.user_id && activeUser?.email) {
      return activeUser.email;
    }
    if (member.role === 'owner') return '대표 계정';
    if (member.role === 'admin') return '매장 관리자';
    return '일반 직원';
  };

  return (
    <div
      className={cn(
        hideHeader ? 'space-y-4' : cn(DESKTOP_CONTAINERS.wide, 'space-y-6 p-4 sm:p-6')
      )}
      data-testid="member-list-page"
    >
      {/* 상단 헤더 또는 Hub용 컴팩트 액션 바 */}
      {hideHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 tabular-nums">
              등록 직원 {members.length}명
            </span>
          </div>
          <div className="flex items-center gap-2">
            <CanAccess resource="members" action="assign_role">
              <button
                type="button"
                onClick={() => setInviteModalOpen(true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                직원 초대
              </button>
            </CanAccess>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </button>
          </div>
        </div>
      ) : (
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-6 w-6 text-slate-800" />
              <h1 className="text-2xl font-black text-slate-900">사원 및 권한 관리</h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                총 {members.length}명
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              사내 직원의 직급과 세부 업무 권한을 관리합니다.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <CanAccess resource="members" action="assign_role">
              <button
                type="button"
                onClick={() => setInviteModalOpen(true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-sm font-bold text-white shadow-xs hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                직원 초대
              </button>
            </CanAccess>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </button>
          </div>
        </header>
      )}

      {/* 상태 알림 배너 */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
          <div className="flex-1">
            <p className="font-bold">오류 안내</p>
            <p className="mt-0.5">{error}</p>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div className="flex-1">
            <p className="font-bold">처리 완료</p>
            <p className="mt-0.5">{successMessage}</p>
          </div>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-emerald-500 hover:text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* 검색 바 */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="이름, 이메일, 사번 또는 직급명으로 검색..."
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
        />
      </div>

      {/* 사원 목록 (데스크톱 테이블 + 모바일 카드) */}
      {loading ? (
        <PageListSkeleton rows={4} message="직원 목록 로딩" />
      ) : filteredMembers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-8 px-4 shadow-xs">
          <EmptyState
            icon={<Users className="w-10 h-10" />}
            title={search.trim() ? '검색 결과가 없습니다.' : '등록된 직원이 없습니다.'}
          />
        </div>
      ) : (
        <StandardDataTable
          data={filteredMembers}
          keyExtractor={(member) => member.id}
          columns={[
            {
              key: 'member',
              header: '직원 정보',
              render: (member) => (
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">
                    {(getMemberDisplayName(member)[0] || 'U').toUpperCase()}
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">
                      {getMemberDisplayName(member)}
                    </p>
                    <p className="text-xs text-slate-400 font-mono">
                      {member.email || (activeUser?.id === member.user_id ? activeUser?.email : null) || '이메일 미등록'}
                    </p>
                  </div>
                </div>
              ),
            },
            {
              key: 'role',
              header: '기본 역할',
              render: (member) => {
                const isOwner = member.role === 'owner';
                if (isOwner) {
                  return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <Shield className="h-3 w-3" />
                      대표 사업자
                    </span>
                  );
                }
                if (member.role === 'admin') {
                  return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                      관리자
                    </span>
                  );
                }
                if (member.role === 'instructor') {
                  return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">
                      강사
                    </span>
                  );
                }
                return (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    일반 직원
                  </span>
                );
              },
            },
            {
              key: 'organization_role_id',
              header: '배정 직급',
              render: (member) => {
                const assignedRole = roles.find((r) => r.id === member.organization_role_id);
                return (
                  <div>
                    {assignedRole ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                          <ShieldCheck className="h-3 w-3 text-slate-800" />
                          {assignedRole.name}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {assignedRole.description || '지정 직급'}
                        </span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                        미배정 (기본 사원)
                      </span>
                    )}
                    {member.feature_permissions && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {Object.entries(member.feature_permissions)
                          .filter(([_, enabled]) => Boolean(enabled))
                          .map(([k]) => {
                            const opt = FEATURE_ASSIGNMENT_OPTIONS.find((f) => f.key === k);
                            if (!opt) return null;
                            return (
                              <span
                                key={k}
                                className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-50 text-slate-700 border border-slate-200/60"
                              >
                                <span>⚙️</span>
                                <span>{opt.label.replace(' 담당', '')}</span>
                              </span>
                            );
                          })}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'is_active',
              header: '상태',
              render: (member) =>
                member.is_active !== false ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    활성
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    비활성
                  </span>
                ),
            },
            {
              key: 'actions',
              header: '권한 관리 액션',
              align: 'right',
              render: (member) => {
                const isOwner = member.role === 'owner';
                return (
                  <CanAccess
                    resource="members"
                    action="assign_role"
                    fallback={
                      <span className="text-xs font-medium text-slate-400">
                        조회 전용 (수정 권한 없음)
                      </span>
                    }
                  >
                    {isOwner ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                        사업자 보호 (변경 불가)
                      </span>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setAssignTarget(member);
                            setSelectedRoleId(member.organization_role_id ?? '');
                            setAssignReason('');
                          }}
                          className="min-h-9 rounded-xl text-xs font-bold gap-1.5"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {member.organization_role_id ? '직급 변경' : '직급 부여'}
                        </Button>

                        {member.organization_role_id ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRevokeTarget(member)}
                            className="min-h-9 rounded-xl border-rose-200 bg-rose-50/50 text-xs font-bold text-rose-700 hover:bg-rose-100 gap-1.5"
                          >
                            <UserX className="h-3.5 w-3.5 text-rose-600" />
                            권한 회수
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </CanAccess>
                );
              },
            },
          ] satisfies StandardColumn<DynamicMemberRow>[]}
          renderMobileCard={(member) => {
            const assignedRole = roles.find((r) => r.id === member.organization_role_id);
            const isOwner = member.role === 'owner';
            const displayName = getMemberDisplayName(member);

            return (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700">
                      {displayName[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">{displayName}</p>
                      <p className="text-[11px] text-slate-400 font-mono truncate">
                        {member.email || `계정 ${member.user_id.slice(0, 8)}`}
                      </p>
                    </div>
                  </div>
                  {member.is_active !== false ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      활성
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                      비활성
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  {isOwner ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <Shield className="h-3 w-3" />
                      대표 사업자
                    </span>
                  ) : member.role === 'admin' ? (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                      관리자
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      일반 직원
                    </span>
                  )}

                  {assignedRole ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-bold text-teal-800">
                      <ShieldCheck className="h-3 w-3 text-teal-700" />
                      {assignedRole.name}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-50 border border-slate-200 px-2.5 py-0.5 text-xs text-slate-500">
                      직급 미배정
                    </span>
                  )}
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                  <CanAccess
                    resource="members"
                    action="assign_role"
                    fallback={
                      <span className="text-xs font-medium text-slate-400">
                        조회 전용 (수정 권한 없음)
                      </span>
                    }
                  >
                    {isOwner ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                        대표 계정 보호됨
                      </span>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setAssignTarget(member);
                            setSelectedRoleId(member.organization_role_id ?? '');
                            setAssignReason('');
                          }}
                          className="min-h-[40px] rounded-xl text-xs font-bold gap-1.5"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          {member.organization_role_id ? '직급 변경' : '직급 부여'}
                        </Button>
                        {member.organization_role_id ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRevokeTarget(member)}
                            className="min-h-[40px] rounded-xl border-rose-200 bg-rose-50/50 text-xs font-bold text-rose-700 hover:bg-rose-100 gap-1.5"
                          >
                            <UserX className="h-3.5 w-3.5 text-rose-600" />
                            권한 회수
                          </Button>
                        ) : null}
                      </>
                    )}
                  </CanAccess>
                </div>
              </div>
            );
          }}
        />
      )}

      {/* ------------------------------------------------------------------------ */}
      {/* 직급 부여/변경 모달 */}
      {/* ------------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title="직급 부여 및 업무 권한 위임"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="ghost"
              size="default"
              onClick={() => setAssignTarget(null)}
              disabled={submitting}
              className="rounded-xl text-sm font-semibold text-slate-600"
            >
              취소
            </Button>
            <Button
              type="button"
              variant="primary"
              size="default"
              onClick={() => void handleAssignRole()}
              disabled={submitting}
              className="rounded-xl text-sm font-bold"
            >
              {submitting ? '처리 중...' : '직급 부여 완료'}
            </Button>
          </div>
        }
      >
        {assignTarget ? (
          <div className="p-6 space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
              <p>
                <strong className="text-slate-800">대상 직원:</strong>{' '}
                {assignTarget.name || assignTarget.email || assignTarget.user_id}
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                User ID: {assignTarget.user_id}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                부여할 직급 선택
              </label>
              <select
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
              >
                <option value="">-- 직급 선택 (미배정 해제) --</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name} {role.description ? `(${role.description})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {selectedRole ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs space-y-2">
                <p className="font-bold text-slate-900">포함된 세부 권한:</p>
                <div className="flex flex-wrap gap-1">
                  {listEnabledPermissionLabels(selectedRole.permissions, scopedCapIds).map((item) => (
                    <span
                      key={item.key}
                      title={item.key}
                      className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                    >
                      ✓ {item.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-bold text-slate-700">
                위임 및 부여 사유 (감사 로그용)
              </label>
              <Input
                type="text"
                inputSize="md"
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                placeholder="예: 2026 하반기 기업 총무팀 위임 관리자 지정"
                className="mt-1.5 rounded-xl text-sm"
              />
            </div>
          </div>
        ) : null}
      </Modal>

      {/* ------------------------------------------------------------------------ */}
      {/* 권한 회수 (기본 사원으로 강등) 컨펌 모달 */}
      {/* ------------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="권한 회수 (기본 사원으로 강등)"
        description={revokeTarget ? `대상: ${revokeTarget.name || revokeTarget.email || revokeTarget.user_id}` : undefined}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="ghost"
              size="default"
              onClick={() => setRevokeTarget(null)}
              disabled={submitting}
              className="rounded-xl text-sm font-semibold text-slate-600"
            >
              취소
            </Button>
            <Button
              type="button"
              variant="danger"
              size="default"
              onClick={() => void handleRevokeRole()}
              disabled={submitting}
              className="rounded-xl text-sm font-bold"
            >
              {submitting ? '회수 처리 중...' : '권한 회수 및 세션 즉시 파기'}
            </Button>
          </div>
        }
      >
        <div className="p-6 space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800">
            권한을 회수하면 해당 직원의 세션이 즉시 만료되며 기본 사원 권한으로 전환됩니다.
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            DB 레벨에서 <code className="font-bold text-slate-700">token_version</code>이 즉시 증가하여,
            해당 직원이 보유 중이던 기존 JWT 토큰은 즉각 무효화(403 차단)됩니다.
          </p>
        </div>
      </Modal>

      {/* 고급 보안·권한 설정 (기본 접힘) */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
          aria-expanded={showAdvanced}
        >
          <div>
            <p className="text-sm font-bold text-slate-800">고급 관리 (직급 변경 이력 · 소유권 이전)</p>
            <p className="text-xs text-slate-500">권한 부여·회수 감사 로그와 대표 사업자 소유권 이전을 관리합니다.</p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
              showAdvanced ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showAdvanced ? (
          <div className="border-t border-slate-100 p-4 space-y-6 bg-slate-50/40">
            {canViewRoleAudit ? (
              <section
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                data-testid="role-delegation-audit"
              >
                <h2 className="text-base font-bold text-slate-900">최근 직급 부여·회수 이력</h2>
                <p className="mt-1 text-xs text-slate-500">
                  누구에게 어떤 직급이 부여·회수되었는지 최근 기록을 확인합니다.
                </p>
                {roleAuditLogs.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-400">최근 이력이 없습니다.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {roleAuditLogs.map((log) => {
                      const after = log.afterData ?? {};
                      const targetId =
                        typeof after.target_member_id === 'string'
                          ? after.target_member_id
                          : log.entityId;
                      const targetMember = members.find((m) => m.id === targetId);
                      const roleId =
                        typeof after.assigned_role_id === 'string' ? after.assigned_role_id : null;
                      const roleName = roleId
                        ? roles.find((r) => r.id === roleId)?.name
                        : null;
                      const reason =
                        typeof after.reason === 'string' && after.reason.trim()
                          ? after.reason
                          : null;
                      return (
                        <li key={log.id} className="py-2.5 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {formatAuditAction(log.action)}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {targetMember
                                ? getMemberDisplayName(targetMember)
                                : targetId
                                  ? `${String(targetId).slice(0, 8)}…`
                                  : '대상 미상'}
                            </span>
                            {roleName ? (
                              <span className="text-xs text-slate-700">→ {roleName}</span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {new Date(log.createdAt).toLocaleString('ko-KR')}
                            {reason ? ` · ${reason}` : ''}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ) : null}

            {/* CEO 대표 사업자 소유권 이전 관리 카드 (대표 전용) */}
            <section>
              <OwnershipTransferCard />
            </section>
          </div>
        ) : null}
      </div>

      {/* 직원 초대 1회용 QR/링크 모달 */}
      <StaffInviteQrModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        roles={inviteRoles}
      />
    
      {/* ------------------------------------------------------------------------ */}
      {/* 회원별 직무 기능 권한(총무/봉사/노경/셔틀 등) 개별 토글 모달 */}
      {/* ------------------------------------------------------------------------ */}
      <Modal
        isOpen={Boolean(featureTarget)}
        onClose={() => setFeatureTarget(null)}
        title="직무 기능 권한 배정"
        description={featureTarget ? `대상: ${featureTarget.name || featureTarget.email} (직급과 무관하게 독립 부여)` : undefined}
        maxWidth="md"
        footer={
          <div className="flex justify-end w-full">
            <Button
              type="button"
              variant="primary"
              size="default"
              onClick={() => setFeatureTarget(null)}
              className="rounded-xl text-xs font-bold"
            >
              닫기
            </Button>
          </div>
        }
      >
        {featureTarget ? (
          <div className="p-6 space-y-2.5">
            {FEATURE_ASSIGNMENT_OPTIONS.map((feat) => {
              const isEnabled = Boolean(featureTarget.feature_permissions?.[feat.key]);
              const isBusy = featureSavingKey === feat.key;

              return (
                <label
                  key={feat.key}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                    isEnabled
                      ? 'border-slate-400 bg-slate-50/50 shadow-2xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    disabled={isBusy}
                    onChange={async (e) => {
                      const checked = e.target.checked;
                      setFeatureSavingKey(feat.key);
                      try {
                        await grantMemberFeaturePermission(featureTarget.id, feat.key, checked);
                        const updated = {
                          ...featureTarget,
                          feature_permissions: {
                            ...(featureTarget.feature_permissions || {}),
                            [feat.key]: checked,
                          },
                        };
                        setFeatureTarget(updated);
                        setMembers((prev) =>
                          prev.map((m) => (m.id === featureTarget.id ? updated : m))
                        );
                        setSuccessMessage(`'${feat.label}' 권한이 ${checked ? '부여' : '회수'}되었습니다.`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : '권한 변경에 실패했습니다.');
                      } finally {
                        setFeatureSavingKey(null);
                      }
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 flex items-center justify-between">
                      <span>{feat.label}</span>
                      {isBusy && <span className="text-[10px] text-slate-800 font-normal">저장 중...</span>}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {feat.desc}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

