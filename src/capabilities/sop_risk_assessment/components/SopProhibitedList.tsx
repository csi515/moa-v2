import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button, Input } from '@/shared/components/ui';

type Props = {
  actions: string[];
  editable: boolean;
  onChange: (actions: string[]) => void;
};

export const SopProhibitedList: React.FC<Props> = ({ actions, editable, onChange }) => {
  return (
    <section className="rounded-2xl border-2 border-red-500 bg-red-50/90 p-5">
      <div className="flex items-center gap-2 text-red-900">
        <ShieldAlert className="h-6 w-6 text-red-600" />
        <h3 className="text-base font-black">현장 생명 직결 절대 금지 행위 (Life-Critical Prohibited Actions)</h3>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {actions.map((action, index) => (
          <li key={`${index}-${action}`} className="flex items-center gap-2 rounded-xl border border-red-200 bg-white/80 p-2">
            {editable ? (
              <Input
                className="h-11 min-w-0 flex-1 border-red-200"
                aria-label={`금지 행위 ${index + 1}`}
                value={action}
                onChange={(event) =>
                  onChange(actions.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))
                }
              />
            ) : (
              <span className="text-sm font-bold text-red-800">{action}</span>
            )}
            {editable ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11 shrink-0 text-red-700 hover:bg-red-100"
                onClick={() => onChange(actions.filter((_, itemIndex) => itemIndex !== index))}
              >
                삭제
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {editable ? (
        <Button
          type="button"
          variant="danger"
          size="md"
          className="mt-3 h-11"
          onClick={() => onChange([...actions, ''])}
        >
          금지 행위 추가
        </Button>
      ) : null}
    </section>
  );
};
