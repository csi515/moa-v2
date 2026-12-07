import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { useClipboard } from '@/shared/hooks';
import { Button, Input, Modal, StandardDataTable, StatusBadge } from '@/shared/components/ui';
import {
  evaluateIncidentSeverity,
  renderIncidentReportSvg,
  formatIncidentNotificationText,
  type IncidentReportItem,
  type IncidentSeverity,
  type IncidentStatus,
} from '../domain/incidentReportEngine';

export const FacilityIncidentReportView: React.FC = () => {
  const [selectedIncident, setSelectedIncident] = useState<IncidentReportItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { copied: copySuccess, copy: copyNotice } = useClipboard({ timeout: 2000 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 폼 입력 상태
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [personName, setPersonName] = useState('');
  const [personRole, setPersonRole] = useState('이용객');
  const [description, setDescription] = useState('');
  const [injuryDetails, setInjuryDetails] = useState('');
  const [emergencyAction, setEmergencyAction] = useState('');
  const [hospitalTransported, setHospitalTransported] = useState(false);
  const [severity, setSeverity] = useState<IncidentSeverity>('minor');

  const { query } = useList<IncidentReportItem>({
    resource: 'facility_incident_reports',
    pagination: { pageSize: 20 },
  });

  const { mutate: createReport } = useCreate<IncidentReportItem>();
  const { mutate: updateReport } = useUpdate<IncidentReportItem>();

  const reports = (query?.data?.data as IncidentReportItem[]) || [];

  const handleHospitalChange = (val: boolean) => {
    setHospitalTransported(val);
    const autoSeverity = evaluateIncidentSeverity({ hospitalTransported: val });
    setSeverity(autoSeverity);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !personName.trim() || !location.trim()) return;

    setIsSubmitting(true);
    createReport(
      {
        resource: 'facility_incident_reports',
        values: {
          incident_title: title,
          incident_date: new Date().toISOString(),
          incident_type: 'injury',
          severity,
          location_in_facility: location,
          involved_person_name: personName,
          involved_person_role: personRole,
          description,
          injury_details: injuryDetails,
          emergency_action_taken: emergencyAction,
          hospital_transported: hospitalTransported,
          status: 'open',
          insurance_claimed: false,
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowCreateModal(false);
          setTitle('');
          setLocation('');
          setPersonName('');
          setDescription('');
          setInjuryDetails('');
          setEmergencyAction('');
          setHospitalTransported(false);
          query?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleStatusChange = (reportId: string, nextStatus: IncidentStatus) => {
    updateReport(
      {
        resource: 'facility_incident_reports',
        id: reportId,
        values: {
          status: nextStatus,
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          query?.refetch();
          if (selectedIncident && selectedIncident.id === reportId) {
            setSelectedIncident({ ...selectedIncident, status: nextStatus });
          }
        },
      }
    );
  };

  const handleCopyNotice = (report: IncidentReportItem) => {
    const text = formatIncidentNotificationText(report);
    void copyNotice(text);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>🚨 시설 안전사고 및 파손 경위 대장</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            원내 사고 발생 시 육하원칙 기록, 보호자 신속 안내 및 0원 W3C SVG 배상책임 경위서를 관리합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="danger"
          size="sm"
          onClick={() => setShowCreateModal(true)}
        >
          + 신규 사고 경위서 작성
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedIncident ? '1fr 400px' : '1fr', gap: '24px' }}>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <StandardDataTable
            data={reports}
            keyExtractor={(rep) => rep.id}
            density="compact"
            emptyTitle="등록된 사고 및 파손 경위서가 없습니다."
            onRowClick={(rep) => setSelectedIncident(rep)}
            columns={[
              {
                key: 'dateLocation',
                header: '일시 / 장소',
                render: (rep) => (
                  <div>
                    <div className="font-semibold text-slate-900">{rep.incidentDate?.slice(0, 10)}</div>
                    <div className="text-slate-500 text-xs">{rep.locationInFacility}</div>
                  </div>
                ),
              },
              {
                key: 'incidentTitle',
                header: '사고 내용',
                render: (rep) => <span className="font-bold text-slate-900">{rep.incidentTitle}</span>,
              },
              {
                key: 'involvedPerson',
                header: '당사자',
                render: (rep) => (
                  <span className="text-slate-700">
                    {rep.involvedPersonName} ({rep.involvedPersonRole})
                  </span>
                ),
              },
              {
                key: 'severity',
                header: '심각도',
                render: (rep) => (
                  <StatusBadge
                    status={
                      rep.severity === 'critical' || rep.severity === 'severe'
                        ? 'danger'
                        : rep.severity === 'moderate'
                        ? 'warning'
                        : 'info'
                    }
                    size="sm"
                    pill
                  >
                    {rep.severity}
                  </StatusBadge>
                ),
              },
              {
                key: 'status',
                header: '상태',
                render: (rep) => (
                  <StatusBadge
                    status={rep.status === 'resolved' ? 'success' : 'warning'}
                    size="sm"
                  >
                    {rep.status}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '관리',
                render: (rep) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyNotice(rep);
                    }}
                  >
                    {copySuccess ? '복사됨!' : '보호자 안내문 복사'}
                  </Button>
                ),
              },
            ]}
          />
        </div>

        {selectedIncident && (
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0 }}>사고 상세 및 공식 경위서</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIncident(null)}
              >
                ✕
              </Button>
            </div>

            <div
              style={{ marginBottom: '16px' }}
              dangerouslySetInnerHTML={{ __html: renderIncidentReportSvg(selectedIncident) }}
            />

            <div style={{ fontSize: '13px', lineHeight: '1.6', marginBottom: '16px' }}>
              <p><strong>상세 경위:</strong> {selectedIncident.description}</p>
              {selectedIncident.injuryDetails && <p><strong>부상 부위:</strong> {selectedIncident.injuryDetails}</p>}
              {selectedIncident.emergencyActionTaken && <p><strong>응급 조치:</strong> {selectedIncident.emergencyActionTaken}</p>}
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b', marginBottom: '8px' }}>
                CAPA · 후속 조치
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>
                사고 후 시정·예방(CAPA)은 작업 파이프라인 등록 및 전자 결재로 연계합니다.
              </p>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <a
                  href="/workspace/pipelines"
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    textAlign: 'center',
                    padding: '8px',
                    fontSize: '12px',
                    borderRadius: '8px',
                    border: '1px solid #c7d2fe',
                    background: '#eef2ff',
                    color: '#3730a3',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  작업 파이프라인에서 CAPA 등록
                </a>
                <a
                  href="/workspace/approvals"
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    textAlign: 'center',
                    padding: '8px',
                    fontSize: '12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  전자 결재로 조치 승인
                </a>
              </div>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b', marginBottom: '8px' }}>상태 변경</div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleStatusChange(selectedIncident.id, 'investigating')}
                  className="flex-1"
                >
                  조사 중
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleStatusChange(selectedIncident.id, 'insurance_processing')}
                  className="flex-1"
                >
                  보험 접수
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleStatusChange(selectedIncident.id, 'resolved')}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  종결 처리
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="🚨 신규 안전사고 및 파손 경위 작성"
        intent="form"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">사고명 / 상황 요약 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 트램펄린 착지 중 발목 접질림"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">발생 장소 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="예: 2층 키즈존 트램펄린"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">당사자 이름 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="예: 김민준"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">상세 사고 경위 *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="사고 발생 경위를 육하원칙으로 간략히 기술하세요."
              rows={3}
              required
              className="w-full p-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">현장 응급 조치 내역</label>
            <Input
              type="text"
              inputSize="sm"
              value={emergencyAction}
              onChange={(e) => setEmergencyAction(e.target.value)}
              placeholder="예: 아이싱 및 압박 붕대 처치"
            />
          </div>

          <div className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              id="hospitalTransport"
              checked={hospitalTransported}
              onChange={(e) => handleHospitalChange(e.target.checked)}
            />
            <label htmlFor="hospitalTransport" className="text-xs font-bold text-rose-600">
              🚑 병원 후송/의료기관 동행 여부 (체크 시 Severe 자동 판정)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreateModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '저장 중...' : '경위서 등록'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
