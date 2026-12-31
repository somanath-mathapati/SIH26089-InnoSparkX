export default function BrandMark({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="10" height="10" rx="3" fill="currentColor" opacity="0.95" />
      <rect x="15" y="3" width="10" height="10" rx="5" fill="#F5AB35" />
      <rect x="3" y="15" width="10" height="10" rx="5" fill="#87C5EB" />
      <rect x="15" y="15" width="10" height="10" rx="3" fill="currentColor" opacity="0.72" />
    </svg>
  );
}
