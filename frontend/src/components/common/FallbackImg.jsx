/** <img> that swaps to `fallback` once if the source fails to load. */
export default function FallbackImg({ fallback, alt = '', ...props }) {
  const handleError = (e) => {
    const img = e.currentTarget;
    if (fallback && img.dataset.fellBack !== '1') {
      img.dataset.fellBack = '1';
      img.src = fallback;
    }
  };
  return <img alt={alt} onError={handleError} {...props} />;
}
