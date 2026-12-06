/** 読み込み中を表す回転する輪。動きを減らす設定では回さず、点滅だけにする */
export default function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-gray-700 motion-reduce:animate-pulse ${className}`}
    />
  );
}
