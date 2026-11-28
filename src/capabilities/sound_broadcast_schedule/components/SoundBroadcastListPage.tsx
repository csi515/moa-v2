import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Volume2, Plus, Play } from 'lucide-react';
import {
  validateScheduleInput,
  type BroadcastScheduleRecord,
  type BroadcastType,
} from '../domain/soundBroadcastEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  FORM_CONTROL_CLASS,
  type ResponsiveColumn,
} from '@/shared/components/ui';

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

const BROADCAST_TYPE_LABELS: Record<BroadcastType, string> = {
  CHIME_BELL: '차임벨',
  CLOSING_ANNOUNCEMENT: '마감 안내',
  SAFETY_GUIDE: '안전 안내',
  BACKGROUND_MUSIC: '배경음악',
};

export const SoundBroadcastListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetTime, setTargetTime] = useState('21:30');
  const [broadcastType, setBroadcastType] = useState<BroadcastType>('CLOSING_ANNOUNCEMENT');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [volume, setVolume] = useState(80);
  const [ttsText, setTtsText] = useState('');

  const { query } = useList<BroadcastScheduleRecord>({
    resource: 'broadcast_schedules',
    sorters: [{ field: 'target_time', order: 'asc' }],
    pagination: { pageSize: 20 },
  });

  const schedules = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createSchedule } = useCreate();
  const { mutate: updateSchedule } = useUpdate();

  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setSelectedDays([...selectedDays, day].sort((a, b) => a - b));
    }
  };

  const resetForm = () => {
    setTitle('');
    setTtsText('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateScheduleInput(title, targetTime, selectedDays);
    if (!validation.isValid) {
      showToast(validation.error || '입력 오류', 'error');
      return;
    }

    createSchedule(
      {
        resource: 'broadcast_schedules',
        values: {
          title: title.trim(),
          target_time: targetTime,
          broadcast_type: broadcastType,
          days_of_week: selectedDays,
          volume_percent: volume,
          tts_text: ttsText.trim() || undefined,
          is_active: true,
        },
      },
      {
        onSuccess: () => {
          showToast('안내방송 스케줄이 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '스케줄 등록 실패');
        },
      }
    );
  };

  const handleTestPlay = (sch: BroadcastScheduleRecord) => {
    if ('speechSynthesis' in window && sch.tts_text) {
      const utter = new SpeechSynthesisUtterance(sch.tts_text);
      utter.volume = sch.volume_percent / 100;
      window.speechSynthesis.speak(utter);
      showToast(`[${sch.title}] 테스트 음성을 재생합니다.`, 'info');
    } else {
      showToast(`[${sch.title}] 차임벨 신호음을 시뮬레이션 재생합니다.`, 'info');
    }
  };

  const toggleActive = (sch: BroadcastScheduleRecord) => {
    updateSchedule(
      {
        resource: 'broadcast_schedules',
        id: sch.id,
        values: { is_active: !sch.is_active },
      },
      {
        onSuccess: () => {
          showToast(`스케줄이 ${!sch.is_active ? '활성화' : '비활성화'}되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderDayPills = (days: number[]) => (
    <div className="flex gap-1">
      {DAY_LABELS.map((dayLabel, idx) => (
        <span
          key={dayLabel}
          className={`w-5 h-5 flex items-center justify-center text-xs rounded-full font-medium ${
            days.includes(idx) ? 'bg-slate-200 text-slate-800 font-bold' : 'text-slate-300'
          }`}
        >
          {dayLabel}
        </span>
      ))}
    </div>
  );

  const renderStatus = (sch: BroadcastScheduleRecord) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="min-h-11 px-1"
      onClick={() => toggleActive(sch)}
    >
      <StatusBadge status={sch.is_active ? 'success' : 'neutral'} size="sm" dot>
        {sch.is_active ? 'ON 활성' : 'OFF 일시정지'}
      </StatusBadge>
    </Button>
  );

  const renderControls = (sch: BroadcastScheduleRecord) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11"
      leftIcon={<Play className="w-3 h-3" aria-hidden />}
      onClick={() => handleTestPlay(sch)}
    >
      테스트 청취
    </Button>
  );

  const columns: ResponsiveColumn<BroadcastScheduleRecord>[] = [
    {
      key: 'target_time',
      header: '재생 시각',
      render: (sch) => (
        <span className="font-mono font-bold text-slate-800 text-base">{sch.target_time}</span>
      ),
    },
    {
      key: 'title',
      header: '방송명',
      render: (sch) => (
        <div>
          <p className="font-semibold text-slate-800">{sch.title}</p>
          {sch.tts_text ? (
            <p className="text-xs font-normal text-slate-400 mt-0.5 truncate max-w-xs">
              &quot;{sch.tts_text}&quot;
            </p>
          ) : null}
          <p className="text-[11px] text-slate-400 mt-0.5">
            {BROADCAST_TYPE_LABELS[sch.broadcast_type] ?? sch.broadcast_type}
          </p>
        </div>
      ),
    },
    {
      key: 'days_of_week',
      header: '반복 요일',
      render: (sch) => renderDayPills(sch.days_of_week),
    },
    {
      key: 'volume_percent',
      header: '음량',
      render: (sch) => <span className="text-slate-500">{sch.volume_percent}%</span>,
    },
    {
      key: 'is_active',
      header: '상태',
      render: (sch) => renderStatus(sch),
    },
    {
      key: 'id',
      header: '제어',
      align: 'right',
      render: (sch) => renderControls(sch),
    },
  ];

  const renderMobileCard = (sch: BroadcastScheduleRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono font-bold text-slate-900">{sch.target_time}</p>
          <p className="font-semibold text-slate-800 mt-0.5">{sch.title}</p>
        </div>
        {sch.is_active ? (
          <StatusBadge status="success" size="sm" dot>
            활성
          </StatusBadge>
        ) : (
          <StatusBadge status="neutral" size="sm">
            정지
          </StatusBadge>
        )}
      </div>
      {renderDayPills(sch.days_of_week)}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
        {renderStatus(sch)}
        {renderControls(sch)}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Volume2 className="w-5 h-5" aria-hidden />}
        title="원내 시보·안내방송 타임테이블 스케줄러"
        description="수업 시작/종료 타임 종소리, 마감 예고 등 정기 안내방송 타임테이블을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 방송 스케줄 추가
          </Button>
        }
      />

      <StandardListView<BroadcastScheduleRecord>
        data={schedules}
        columns={columns}
        keyExtractor={(sch) => sch.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '방송명·TTS 검색',
          searchFields: ['title', 'tts_text'],
        }}
        emptyState={{
          title: '등록된 안내방송 스케줄이 없습니다',
          description: '정기 안내방송 시각과 요일을 등록해 자동 재생을 설정할 수 있습니다.',
          actionLabel: '신규 방송 스케줄 추가',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 안내방송 스케줄 등록"
        onSubmit={handleCreate}
        submitLabel="스케줄 저장"
        maxWidth="md"
      >
        <FormField label="방송 타이틀" htmlFor="broadcast-title" required>
          <Input
            id="broadcast-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 마감 30분 전 퇴실 준비 안내"
            required
          />
        </FormField>
        <FormField label="방송 유형" htmlFor="broadcast-type">
          <select
            id="broadcast-type"
            value={broadcastType}
            onChange={(e) => setBroadcastType(e.target.value as BroadcastType)}
            className={FORM_CONTROL_CLASS}
          >
            {(Object.keys(BROADCAST_TYPE_LABELS) as BroadcastType[]).map((key) => (
              <option key={key} value={key}>
                {BROADCAST_TYPE_LABELS[key]}
              </option>
            ))}
          </select>
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="재생 시각 (HH:mm)" htmlFor="target-time" required>
            <Input
              id="target-time"
              type="time"
              value={targetTime}
              onChange={(e) => setTargetTime(e.target.value)}
              className="font-mono font-bold"
              required
            />
          </FormField>
          <FormField label="방송 음량(%)" htmlFor="volume">
            <Input
              id="volume"
              type="number"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </FormField>
        </div>
        <FormField label="반복 요일 선택" htmlFor="day-0" required>
          <div className="flex justify-between gap-1" id="day-0">
            {DAY_LABELS.map((label, idx) => (
              <Button
                key={label}
                type="button"
                variant={selectedDays.includes(idx) ? 'primary' : 'outline'}
                size="sm"
                className="flex-1 min-h-11 text-xs font-semibold"
                onClick={() => toggleDay(idx)}
              >
                {label}
              </Button>
            ))}
          </div>
        </FormField>
        <FormField label="음성 안내 문구 (TTS 텍스트)" htmlFor="tts-text">
          <textarea
            id="tts-text"
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            placeholder="예: 이용자 여러분 안녕하십니까. 잠시 후 10시에 매장이 마감되오니 개인 소지품을 챙겨주시기 바랍니다."
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={3}
          />
        </FormField>
      </FormModal>
    </div>
  );
};