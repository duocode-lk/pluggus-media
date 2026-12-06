import { Icon } from '../components/Icon';
import { type Theme, useTheme } from '../lib/theme';
import styles from './Header.module.css';

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const LABEL: Record<Theme, string> = {
  system: 'Theme: same as device',
  light: 'Theme: light',
  dark: 'Theme: dark',
};
const ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const;

export function ThemeToggle() {
  const { theme, choose } = useTheme();
  return (
    <button
      type="button"
      className={styles.iconBtn}
      onClick={() => choose(NEXT[theme])}
      aria-label={`${LABEL[theme]}. Change theme`}
      title={LABEL[theme]}
    >
      <Icon name={ICON[theme]} size={20} />
    </button>
  );
}
