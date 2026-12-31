import { safeImageUrl } from '../utils/urls';

export default function SafeImg({ src, title, fallback, className = '' }) {
  const cover = safeImageUrl(src);

  if (!cover) return <>{fallback}</>;

  return (
    <img
      src={cover}
      alt={title ? `Cover of ${title}` : ''}
      className={className}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}