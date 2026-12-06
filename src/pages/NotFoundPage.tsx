import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { Button, EmptyState } from '@/shared/components';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8">
        <EmptyState
          icon={<Compass className="w-10 h-10 text-slate-400" />}
          title="페이지를 찾을 수 없습니다"
          description="요청하신 경로가 변경되었거나 존재하지 않습니다. 홈으로 이동해 다시 이용해 주세요."
          className="!border-none !bg-transparent !p-0"
        />
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(-1)}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            이전 화면
          </Button>
          <Button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            leftIcon={<Home className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            홈으로 이동
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
