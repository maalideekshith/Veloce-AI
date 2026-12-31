import { useId } from 'react'

const BLADE_PATH =
  'M32 6C44.8 6 55.2 14.5 57.1 26.7C57.6 30.1 54.5 32.8 51.3 31.3C46 28.8 42.1 24.4 39.5 19.6C37.4 15.8 34.9 14.1 31.5 14.1C26.5 14.1 22.8 16.9 20.5 21.1C19.2 23.4 16 22.9 15.6 20.3C14.8 14.5 22.3 6 32 6Z'

function BrandLogo({ size = 28, className = '', showGlow = false }) {
  const rawId = useId()
  const id = rawId.replace(/:/g, '')

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${
        showGlow ? 'drop-shadow-[0_0_20px_rgba(99,102,241,0.5)]' : ''
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden='true'
    >
      <svg
        width={size}
        height={size}
        viewBox='0 0 64 64'
        fill='none'
        xmlns='http://www.w3.org/2000/svg'
      >
        <defs>
          <linearGradient id={`${id}-b1`} x1='18' y1='6' x2='55' y2='32' gradientUnits='userSpaceOnUse'>
            <stop offset='0%' stopColor='#818cf8' />
            <stop offset='100%' stopColor='#6366f1' />
          </linearGradient>
          <linearGradient id={`${id}-b2`} x1='54' y1='26' x2='24' y2='58' gradientUnits='userSpaceOnUse'>
            <stop offset='0%' stopColor='#c084fc' />
            <stop offset='100%' stopColor='#22d3ee' />
          </linearGradient>
          <linearGradient id={`${id}-b3`} x1='12' y1='56' x2='26' y2='10' gradientUnits='userSpaceOnUse'>
            <stop offset='0%' stopColor='#38bdf8' />
            <stop offset='100%' stopColor='#818cf8' />
          </linearGradient>
        </defs>

        <path d={BLADE_PATH} fill={`url(#${id}-b1)`} />
        <path d={BLADE_PATH} fill={`url(#${id}-b2)`} transform='rotate(120 32 32)' />
        <path d={BLADE_PATH} fill={`url(#${id}-b3)`} transform='rotate(240 32 32)' />
        <circle cx='32' cy='32' r='4.2' fill='#f8fafc' />
      </svg>
    </span>
  )
}

export default BrandLogo
