// SPDX-FileCopyrightText: JR Lanteigne <root@dnim.dev>
// SPDX-FileCopyrightText: 2026 iinze0
// SPDX-License-Identifier: GPL-3.0-or-later
export default function SharkfinLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Keylab"
      role="img"
    >
      <rect width="64" height="64" rx="14" fill="#140e22"/><rect x="9" y="9" width="46" height="46" rx="11" fill="none" stroke="#a855f7" strokeWidth="3.5"/><path d="M24 20v24M42 20 28 32l14 12" fill="none" stroke="#f5f3ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
