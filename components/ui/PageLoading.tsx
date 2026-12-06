import Spinner from './Spinner';

/** 画面を切り替えている間に、押したことが伝わるよう中央に出す */
export default function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex h-screen items-center justify-center gap-3 bg-white text-sm text-gray-600">
      <Spinner className="h-5 w-5" />
      {label}
    </div>
  );
}
