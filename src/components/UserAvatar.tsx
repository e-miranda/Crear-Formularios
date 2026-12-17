import React from 'react';
import { useI18n } from '../i18n/I18nContext';

interface UserAvatarProps {
  name?: string;
  roleId?: string;
  isLocked?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  inverted?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
  xl: 'w-16 h-16',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  roleId,
  isLocked = false,
  size = 'md',
  inverted = false,
  className = '',
}) => {
  const { tr } = useI18n();
  const displayName = name || tr('Usuario', 'User');
  const boxSize = SIZE_CLASSES[size];

  let containerClasses =
    'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-100';

  if (inverted) {
    containerClasses =
      'bg-white text-blue-700 border-white ring-2 ring-blue-300/70 shadow-sm';
  } else if (isLocked || roleId === 'owner') {
    containerClasses =
      'bg-red-50 text-red-700 border-red-200 ring-1 ring-red-100';
  } else if (roleId === 'creator' || roleId === 'user') {
    containerClasses =
      'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-100';
  }

  return (
    <div
      title={displayName}
      aria-label={displayName}
      className={`${boxSize} rounded-full border flex items-end justify-center overflow-hidden shrink-0 ${containerClasses} ${className}`}
    >
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="w-full h-full"
      >
        <circle cx="16" cy="11.5" r="5" fill="currentColor" opacity="0.92" />
        <path
          d="M5.5 29.5c0-5.1 4.7-8.8 10.5-8.8s10.5 3.7 10.5 8.8v2.5H5.5v-2.5z"
          fill="currentColor"
          opacity="0.78"
        />
      </svg>
    </div>
  );
};
