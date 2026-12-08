import theme from '../../theme';
import { retintStyles, tableLocation } from '../tableColors';

describe('tableLocation', () => {
  test('a game plays on its home table away from the Mint', () => {
    expect(tableLocation('casino', 'casino')).toBe('casino');
    expect(tableLocation('museum', 'bank')).toBe('museum');
    expect(tableLocation('jewelry', null)).toBe('jewelry');
  });

  test('every game plays on the Mint table at the Mint', () => {
    expect(tableLocation('bank', 'mint')).toBe('mint');
    expect(tableLocation('casino', 'mint')).toBe('mint');
  });
});

describe('retintStyles', () => {
  const styles = {
    container: { flex: 1, backgroundColor: theme.locationFelt.casino },
    panel: { backgroundColor: theme.locationPanel.casino, borderColor: theme.locationPanel.casino, padding: 4 },
    accent: { backgroundColor: theme.locationAccents.casino, color: theme.colors.gold },
  };

  test('returns the same styles on the home table', () => {
    expect(retintStyles(styles, 'casino', 'casino')).toBe(styles);
  });

  test('swaps felt and panel for the Mint and leaves everything else', () => {
    const mint = retintStyles(styles, 'casino', 'mint');
    expect(mint.container).toEqual({ flex: 1, backgroundColor: theme.locationFelt.mint });
    expect(mint.panel).toEqual({
      backgroundColor: theme.locationPanel.mint,
      borderColor: theme.locationPanel.mint,
      padding: 4,
    });
    expect(mint.accent).toEqual(styles.accent);
    expect(styles.container.backgroundColor).toBe(theme.locationFelt.casino);
  });

  test('the Bank felt and panel are the base green colors', () => {
    const bank = { container: { backgroundColor: theme.colors.bgPrimary }, panel: { backgroundColor: theme.colors.bgPanel } };
    const mint = retintStyles(bank, 'bank', 'mint');
    expect(mint.container.backgroundColor).toBe(theme.locationFelt.mint);
    expect(mint.panel.backgroundColor).toBe(theme.locationPanel.mint);
  });

  test('reuses the retinted styles across renders', () => {
    expect(retintStyles(styles, 'casino', 'mint')).toBe(retintStyles(styles, 'casino', 'mint'));
  });
});
