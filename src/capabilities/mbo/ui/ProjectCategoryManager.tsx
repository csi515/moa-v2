import React, { useState } from 'react';
import { Plus, Archive, RotateCcw } from 'lucide-react';
import { Modal } from '@/shared/components/ui/Modal';
import { Button, Input } from '@/shared/components/ui';
import {
  listActiveCategories,
  validateCategoryDraft,
  type ProjectCategory,
} from '../domain/projectCategoryEngine';
import {
  archiveProjectCategory,
  createProjectCategory,
  renameProjectCategory,
  restoreProjectCategory,
} from '../services/projectCategoryService';
import { showToast } from '@/shared/feedback/uiFeedback';

type Props = {
  organizationId: string;
  categories: ProjectCategory[];
  onChanged: () => void;
  onClose: () => void;
};

export const ProjectCategoryManager: React.FC<Props> = ({
  organizationId,
  categories,
  onChanged,
  onClose,
}) => {
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#4f46e5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const active = listActiveCategories(categories);
  const archived = categories.filter((c) => !c.isActive);

  const handleCreate = async () => {
    setError(null);
    const check = validateCategoryDraft({ label, color }, categories);
    if (!check.isValid) {
      setError(check.error ?? '입력 오류');
      return;
    }
    setBusy(true);
    try {
      await createProjectCategory(organizationId, { label, color }, categories);
      setLabel('');
      showToast('분류가 추가되었습니다.', 'success');
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '추가 실패');
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (cat: ProjectCategory) => {
    const next = cat.label;
    if (!next) return;
    try {
      await renameProjectCategory(cat.id, organizationId, next, categories);
      showToast('이름이 변경되었습니다.', 'success');
      onChanged();
    } catch (cause) {
      showToast.error(cause, '변경 실패');
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="프로젝트 분류 관리"
      description="연구·품질·기술 등 분류를 사업장에서 자유롭게 추가·이름변경할 수 있습니다. 삭제는 보관(비활성)만 가능합니다."
      maxWidth="lg"
      intent="form"
    >
      <div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            className="h-12 flex-1"
            placeholder="새 분류 이름 (예: 기술대응)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <Input
            type="color"
            className="h-12 w-14 p-1"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label="분류 색상"
          />
          <Button
            type="button"
            variant="primary"
            size="md"
            className="h-12"
            onClick={() => void handleCreate()}
            disabled={busy}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            추가
          </Button>
        </div>
        {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}

        <ul className="mt-4 space-y-2">
          {active.map((cat) => (
            <li
              key={cat.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: cat.color || '#64748b' }}
                />
                <div>
                  <div className="text-sm font-bold text-slate-900">{cat.label}</div>
                  <div className="text-[10px] text-slate-400">{cat.categoryKey}</div>
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-12"
                  onClick={() => void handleRename(cat)}
                >
                  이름변경
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-12 text-rose-700 hover:bg-rose-50"
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                  onClick={() => {
                    void archiveProjectCategory(cat.id, organizationId)
                      .then(() => {
                        showToast('분류를 보관했습니다. 기존 프로젝트는 유지됩니다.', 'info');
                        onChanged();
                      })
                      .catch((cause) => {
                        showToast.error(cause, '보관 실패');
                      });
                  }}
                >
                  보관
                </Button>
              </div>
            </li>
          ))}
          {active.length === 0 ? (
            <li className="py-6 text-center text-sm text-slate-500">활성 분류가 없습니다. 위에서 추가하세요.</li>
          ) : null}
        </ul>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-4 text-slate-500 underline"
          onClick={() => setShowArchived((v) => !v)}
        >
          {showArchived ? '보관 목록 숨기기' : `보관된 분류 ${archived.length}건 보기`}
        </Button>

        {showArchived ? (
          <ul className="mt-2 space-y-2">
            {archived.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 px-3 py-2 opacity-80"
              >
                <span className="text-sm text-slate-600">{cat.label}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-12 text-emerald-700 hover:bg-emerald-50"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => {
                    void restoreProjectCategory(cat.id, organizationId)
                      .then(() => {
                        showToast('분류를 복구했습니다.', 'success');
                        onChanged();
                      })
                      .catch((cause) => {
                        showToast.error(cause, '복구 실패');
                      });
                  }}
                >
                  복구
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Modal>
  );
};
