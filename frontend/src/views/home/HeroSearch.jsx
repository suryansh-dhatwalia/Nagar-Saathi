import { useEffect, useRef, useState } from 'react';
import { searchDirectory } from '../../store/actions/ui';

/** Home search bar: submitting opens Find Services with the query, then clears itself. */
export default function HeroSearch() {
  const [value, setValue] = useState('');
  const inputRef = useRef(null);
  const isPhone = usePhoneWidth();

  const handleSubmit = (event) => {
    event.preventDefault();
    searchDirectory(value);
    setValue('');
  };

  return (
    <form onSubmit={handleSubmit} role="search" className="ns-search relative max-w-2xl mx-auto">
      <button type="submit" aria-label="Search" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base leading-none">🔍</button>{' '}
      <input
        ref={inputRef}
        type="search"
        id="hero-search-input"
        enterKeyHint="search"
        autoComplete="off"
        placeholder={isPhone ? 'Search doctor, plumber…' : 'Search services — doctor, electrician, plumber, rent a car…'}
        aria-label="Find services"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={`ns-search-input apna-input w-full pl-10 sm:pl-11 ${value ? 'pr-12' : 'pr-4 sm:pr-12'} py-3 bg-darkcard border border-darkborder rounded-full text-sm sm:text-base text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-md`}
      />{' '}
      <button
        type="button"
        id="clear-hero-search"
        onClick={() => {
          setValue('');
          inputRef.current?.focus();
        }}
        aria-label="Clear search"
        className={`${value ? '' : 'hidden '}absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400 text-base font-bold`}
      >
        ✕
      </button>{' '}
      <select id="hero-locality-select" className="hidden" aria-hidden="true" tabIndex="-1" defaultValue="ALL">
        <option value="ALL">ALL</option>
      </select>
    </form>
  );
}

/** True on phone-width screens (under 640px), so the search hint can be short enough to show whole. */
function usePhoneWidth() {
  const query = '(max-width: 639px)';
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setIsPhone(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return isPhone;
}
