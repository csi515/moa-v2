import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  DEFAULT_MEAL_SURVEY_SETTINGS,
  activeMealSlots,
  mealSlotLabel,
  mealStatusLabel,
  responseMapKey,
  toDateKey,
  weekRange,
  type MealSlot,
  type MealSurveySettings,
} from '../domain/mealSurveyEngine';
import {
  listMealSurveyOverview,
  settingsRowToDomain,
  type MealSurveyOverview,
} from '../mealSurveyService';
import { MealSurveyManageGate } from './MealSurveyAccessGate';
import { PageListSkeleton, Button, StandardDataTable } from '@/shared/components/ui';

function overviewSettings(overview: MealSurveyOverview | null): MealSurveySettings {
  if (!overview) return { ...DEFAULT_MEAL_SURVEY_SETTINGS };
  return settingsRowToDomain({
    organization_id: '',
    offer_breakfast: overview.settings.offer_breakfast,
    offer_lunch: overview.settings.offer_lunch,
    offer_dinner: overview.settings.offer_dinner,
  });
}

const MealSurveyManageInner: React.FC = () => {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id ?? '';
  const [anchor, setAnchor] = useState(() => new Date());
  const range = useMemo(() => weekRange(anchor), [anchor]);
  const [overview, setOverview] = useState<MealSurveyOverview | null>(null);
  const [loading, setLoading] = useState(false);

  const slots = useMemo(() => activeMealSlots(overviewSettings(overview)), [overview]);

  const reload = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const data = await listMealSurveyOverview(orgId, range.from, range.to);
      setOverview(data);
    } catch (cause) {
      showToast.error(cause, '현황 조회에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, [orgId, range.from, range.to]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const dayMap = useMemo(() => {
    const map = new Map<string, { eating: number; skipping: number; unset: number }>();
    for (const d of overview?.days ?? []) {
      map.set(responseMapKey(d.meal_date, d.meal_slot), {
        eating: d.eating_count,
        skipping: d.skipping_count,
        unset: d.unset_count,
      });
    }
    return map;
  }, [overview]);

  const dates = useMemo(() => {
    const set = new Set<string>();
    for (const d of overview?.days ?? []) set.add(d.meal_date);
    return [...set].sort();
  }, [overview]);

  function memberStatus(memberId: string, mealDate: string, slot: MealSlot) {
    const member = overview?.members.find((m) => m.member_id === memberId);
    const hit = member?.responses.find((r) => r.meal_date === mealDate && r.meal_slot === slot);
    return hit?.status ?? null;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 pb-24">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">조리팀 식수 모니터</h1>
          <p className="mt-1 text-sm text-slate-500">
            확정 식수(식사) · 대상 {overview?.member_count ?? '—'}명 · {range.from} ~ {range.to}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link
            to="/workspace/meal-survey/settings"
            className="rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
          >
            슬롯 설정
          </Link>
          <Link
            to="/workspace/meal-survey"
            className="rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
          >
            내 식수
          </Link>
        </div>
      </header>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11"
          onClick={() =>
            setAnchor((prev) => {
              const next = new Date(prev);
              next.setDate(next.getDate() - 7);
              return next;
            })
          }
          aria-label="이전 주"
        >
          ‹
        </Button>
        <span className="text-sm font-medium text-slate-800">
          {range.from} ~ {range.to}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11"
          onClick={() =>
            setAnchor((prev) => {
              const next = new Date(prev);
              next.setDate(next.getDate() + 7);
              return next;
            })
          }
          aria-label="다음 주"
        >
          ›
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => setAnchor(new Date())}
        >
          이번 주
        </Button>
      </div>

      {loading && !overview ? (
        <PageListSkeleton rows={5} message="식수 현황 로딩" />
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-800">일자 × 슬롯 합계</h2>
            <StandardDataTable
              data={dates.map((mealDate) => ({ mealDate }))}
              keyExtractor={(row) => row.mealDate}
              columns={[
                {
                  key: 'mealDate',
                  header: '날짜',
                  render: (row) => (
                    <span className={`whitespace-nowrap text-slate-700 ${row.mealDate === toDateKey(new Date()) ? 'font-bold text-amber-700' : ''}`}>
                      {row.mealDate}
                    </span>
                  ),
                },
                ...slots.map((slot) => ({
                  key: `slot-${slot}`,
                  header: mealSlotLabel(slot),
                  render: (row: { mealDate: string }) => {
                    const agg = dayMap.get(responseMapKey(row.mealDate, slot));
                    return (
                      <span className="text-slate-700">
                        {agg ? `식사 ${agg.eating} · 미식 ${agg.skipping} · 미응 ${agg.unset}` : '—'}
                      </span>
                    );
                  },
                })),
              ]}
            />
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-800">멤버별</h2>
            <StandardDataTable
              data={overview?.members ?? []}
              keyExtractor={(member) => member.member_id}
              columns={[
                {
                  key: 'display_name',
                  header: '이름',
                  render: (member) => (
                    <span className="whitespace-nowrap font-medium text-slate-800">
                      {member.display_name}
                    </span>
                  ),
                },
                ...dates.flatMap((mealDate) =>
                  slots.map((slot) => ({
                    key: `${mealDate}-${slot}`,
                    header: `${mealDate.slice(5)} ${mealSlotLabel(slot)}`,
                    render: (member: { member_id: string; display_name: string }) => {
                      const status = memberStatus(member.member_id, mealDate, slot);
                      return (
                        <span className="text-center text-xs text-slate-600">
                          {mealStatusLabel(status)}
                        </span>
                      );
                    },
                  }))
                ),
              ]}
            />
          </section>
        </>
      )}
    </div>
  );
};

export const MealSurveyManagePage: React.FC = () => (
  <MealSurveyManageGate>
    <MealSurveyManageInner />
  </MealSurveyManageGate>
);
