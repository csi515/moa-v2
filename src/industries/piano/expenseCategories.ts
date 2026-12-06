import type { IndustryExpenseCategory } from '@/core/industry/pluginTypes';
import { COMMON_EXPENSE_CATEGORIES, PIANO_EXPENSE_CATEGORIES } from '@/capabilities/billing/finance/categories';

/** 피아노 학원 지출 카테고리(공통 포함). 빈 업종 값도 이 목록이다. */
export function pianoExpenseCategories(): IndustryExpenseCategory[] {
  return [...COMMON_EXPENSE_CATEGORIES, ...PIANO_EXPENSE_CATEGORIES];
}

/** 피아노 학원 수입 카테고리 */
export function pianoIncomeCategories(): IndustryExpenseCategory[] {
  return [
    { value: 'membership', label: '정규 수강료' },
    { value: 'session', label: '특강·원데이 레슨' },
    { value: 'textbook', label: '교재·악보비' },
    { value: 'rental', label: '연습실 이용료' },
    { value: 'recital', label: '연주회·콩쿠르비' },
    { value: 'grant', label: '지원금/보조금' },
    { value: 'other', label: '기타 수입' },
  ];
}
