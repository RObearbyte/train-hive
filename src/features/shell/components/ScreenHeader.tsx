import type { ReactNode } from 'react';
import { View } from 'react-native';

import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { Hero, useTheme } from '@/ui';

export interface ScreenHeaderProps {
  /** Plain title text. */
  title?: string;
  /** Replaces the title (Home shows the community name and the greeting). */
  heading?: ReactNode;
  /** Extra controls between the title and the bell. */
  actions?: ReactNode;
  /** The bell is the default; the notification centre itself turns it off. */
  showBell?: boolean;
  /** Extra content on the hero, e.g. a row of numbers. */
  children?: ReactNode;
}

/** The hero of a main screen: title on the left, the notification bell on the right. Pass it to `Screen hero`. */
export function ScreenHeader({ title, heading, actions, showBell = true, children }: ScreenHeaderProps) {
  const { spacing } = useTheme();
  return (
    <Hero
      title={title}
      titleVariant="display"
      heading={heading}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {actions}
          {showBell ? <NotificationBell /> : null}
        </View>
      }
    >
      {children}
    </Hero>
  );
}
