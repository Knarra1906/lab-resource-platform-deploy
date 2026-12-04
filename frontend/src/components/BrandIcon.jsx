export default function BrandIcon({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3h6" />
      <path d="M10 3v5.4L5.2 16.6A2.2 2.2 0 0 0 7.1 20h9.8a2.2 2.2 0 0 0 1.9-3.4L14 8.4V3" />
      <path d="M7.5 15h9" />
      <circle cx="18.5" cy="5.5" r="2" fill="currentColor" />
    </svg>
  )
}
