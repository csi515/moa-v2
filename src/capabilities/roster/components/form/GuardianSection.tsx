import React from 'react';
import {
  Phone,
  Mail,
  UserPlus,
  Link2,
  Trash2,
  Search,
} from 'lucide-react';
import type { Parent } from '@/types/customer';
import type { GuardianRelationship } from '@/core/parent/types';
import {
  getParentChildNames,
  GUARDIAN_RELATIONSHIP_LABELS,
} from '@/core/parent/guardianHelpers';
import type { GuardianFormEntry } from './studentFormTypes';
import { RELATIONSHIP_OPTIONS } from './studentFormTypes';
import { STUDENT_FORM_FIELD_IDS } from './studentFormValidation';
import { useModuleLabels } from '@/core/labels';
import { FORM_CONTROL_ERROR_CLASS } from '@/shared/components/ui/FormField';
import { Button, Input } from '@/shared/components/ui';
import { formatSmartPhoneInput } from './studentSmartInputHelpers';

interface Props {
  isEdit: boolean;
  canInviteParent: boolean;
  guardians: GuardianFormEntry[];
  activeSearchIdx: number | null;
  searchResults: Parent[];
  onAddGuardian: () => void;
  onUpdateGuardian: (idx: number, patch: Partial<GuardianFormEntry>) => void;
  onSetPrimary: (idx: number) => void;
  onRemoveGuardian: (idx: number) => void;
  onSelectExistingParent: (idx: number, parent: Parent) => void;
  onFocusSearch: (idx: number) => void;
  errors?: Record<string, string>;
}

export const GuardianSection: React.FC<Props> = ({
  isEdit,
  canInviteParent,
  guardians,
  activeSearchIdx,
  searchResults,
  onAddGuardian,
  onUpdateGuardian,
  onSetPrimary,
  onRemoveGuardian,
  onSelectExistingParent,
  onFocusSearch,
  errors,
}) => {
  const fieldErrors = errors ?? {};
  const labels = useModuleLabels();
  const contactLabel = labels.contact.singular;

  return (
  <section id={STUDENT_FORM_FIELD_IDS.guardians}>
    <div className="flex items-center justify-between mb-3">
      <div>
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
          <Phone className="w-3.5 h-3.5" /> {contactLabel} 연결
        </h4>
        {isEdit && (
          <p className="text-[11px] text-slate-500 mt-1">
            부·모 각각 별도 계정으로 연결할 수 있습니다. {contactLabel} 추가 후 저장하면 연결이 반영됩니다.
          </p>
        )}
        {fieldErrors.guardians && (
          <p className="text-xs text-rose-600 mt-1" role="alert">
            {fieldErrors.guardians}
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onAddGuardian}
        leftIcon={<UserPlus className="w-3.5 h-3.5" />}
        className="text-slate-800 shrink-0 min-h-[44px]"
      >
        {contactLabel} 추가
      </Button>
    </div>

    <div className="space-y-4">
      {guardians.map((g, idx) => (
        <div key={g.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              {contactLabel} {idx + 1}
              {g.isPrimary && (
                <span className="ml-2 text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-md">
                  주 {contactLabel}
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              {!g.isPrimary && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onSetPrimary(idx)}
                  className="text-[10px] text-slate-800 font-bold px-1.5 min-h-0 h-auto"
                >
                  주 {contactLabel}로
                </Button>
              )}
              {guardians.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onRemoveGuardian(idx)}
                  className="text-rose-500 hover:bg-rose-50 min-w-[44px] min-h-[44px]"
                  title="연결 해제"
                  aria-label={`${contactLabel} 연결 해제`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant={g.mode === 'existing' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onUpdateGuardian(idx, { mode: 'existing' })}
              leftIcon={<Link2 className="w-3 h-3" />}
              className="flex-1"
            >
              기존 {contactLabel}
            </Button>
            <Button
              type="button"
              variant={g.mode === 'new' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => onUpdateGuardian(idx, { mode: 'new', existingParentId: '' })}
              leftIcon={<UserPlus className="w-3 h-3" />}
              className="flex-1"
            >
              새 {contactLabel}
            </Button>
          </div>

          {g.mode === 'existing' ? (
            <div className="relative">
              <Input
                id={STUDENT_FORM_FIELD_IDS.guardianExisting(idx)}
                type="search"
                placeholder="이름·전화·자녀명으로 검색"
                value={g.parentSearch}
                onFocus={() => onFocusSearch(idx)}
                onChange={(e) =>
                  onUpdateGuardian(idx, {
                    parentSearch: e.target.value,
                    existingParentId: '',
                  })
                }
                leftIcon={<Search className="w-4 h-4" />}
                hasError={Boolean(fieldErrors[`guardian-${idx}-existing`])}
                aria-invalid={Boolean(fieldErrors[`guardian-${idx}-existing`])}
                className="bg-white min-h-[44px]"
              />
              {fieldErrors[`guardian-${idx}-existing`] && (
                <p className="mt-1 text-xs text-rose-600" role="alert">
                  {fieldErrors[`guardian-${idx}-existing`]}
                </p>
              )}
              {activeSearchIdx === idx && searchResults.length > 0 && (
                <div className="absolute z-10 inset-x-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                  {searchResults.map((p) => (
                    <Button
                      key={p.id}
                      type="button"
                      variant="ghost"
                      onClick={() => onSelectExistingParent(idx, p)}
                      className="w-full h-auto flex-col items-start text-left px-3 py-2.5 rounded-none border-b border-slate-50 last:border-0 font-normal"
                    >
                      <p className="text-sm font-bold text-slate-900">{p.name}</p>
                      <p className="text-[10px] text-slate-500">{p.phone}</p>
                      <p className="text-[10px] text-slate-800">
                        자녀: {getParentChildNames(p).join(', ') || '없음'}
                      </p>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Input
                  id={STUDENT_FORM_FIELD_IDS.guardianName(idx)}
                  type="text"
                  placeholder={`${contactLabel} 이름 *`}
                  value={g.name}
                  onChange={(e) => onUpdateGuardian(idx, { name: e.target.value })}
                  hasError={Boolean(fieldErrors[`guardian-${idx}-name`])}
                  aria-invalid={Boolean(fieldErrors[`guardian-${idx}-name`])}
                  className="bg-white min-h-[44px]"
                />
                {fieldErrors[`guardian-${idx}-name`] && (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {fieldErrors[`guardian-${idx}-name`]}
                  </p>
                )}
              </div>
              <div>
                <Input
                  id={STUDENT_FORM_FIELD_IDS.guardianPhone(idx)}
                  type="tel"
                  inputMode="tel"
                  placeholder="전화번호 * (010 또는 8자리 입력)"
                  value={g.phone}
                  onChange={(e) => onUpdateGuardian(idx, { phone: formatSmartPhoneInput(e.target.value) })}
                  hasError={Boolean(fieldErrors[`guardian-${idx}-phone`])}
                  aria-invalid={Boolean(fieldErrors[`guardian-${idx}-phone`])}
                  className="bg-white min-h-[44px]"
                />
                {fieldErrors[`guardian-${idx}-phone`] && (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {fieldErrors[`guardian-${idx}-phone`]}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">관계</label>
              <select
                value={g.relationship}
                onChange={(e) =>
                  onUpdateGuardian(idx, { relationship: e.target.value as GuardianRelationship })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {RELATIONSHIP_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {GUARDIAN_RELATIONSHIP_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Mail className="w-3 h-3" /> 이메일
              </label>
              <Input
                id={STUDENT_FORM_FIELD_IDS.guardianEmail(idx)}
                type="email"
                value={g.email}
                onChange={(e) => onUpdateGuardian(idx, { email: e.target.value })}
                hasError={Boolean(fieldErrors[`guardian-${idx}-email`])}
                aria-invalid={Boolean(fieldErrors[`guardian-${idx}-email`])}
                className="bg-white min-h-[44px]"
              />
              {fieldErrors[`guardian-${idx}-email`] && (
                <p className="mt-1 text-xs text-rose-600" role="alert">
                  {fieldErrors[`guardian-${idx}-email`]}
                </p>
              )}
            </div>
          </div>

          {canInviteParent && g.mode === 'new' && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={g.invite}
                onChange={(e) => onUpdateGuardian(idx, { invite: e.target.checked })}
                disabled={!g.email.trim()}
              />
              등록과 동시에 {contactLabel} 포털 초대
            </label>
          )}
        </div>
      ))}
    </div>
  </section>
  );
};
