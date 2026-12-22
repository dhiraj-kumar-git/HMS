import theme from './index';

describe('BITS Medical Centre Chakra Theme', () => {
  it('defines BITS Pilani brand navy, gold, and crimson palettes', () => {
    expect(theme.colors.brand[600]).toBe('#16489A');
    expect(theme.colors.brand[800]).toBe('#0C2756');
    expect(theme.colors.bitsGold[500]).toBe('#D69E2E');
    expect(theme.colors.bitsCrimson[500]).toBe('#C53030');
  });

  it('defines consistent semantic tokens and font stacks', () => {
    expect(theme.fonts.heading).toContain('Inter');
    expect(theme.fonts.body).toContain('Inter');
    expect(theme.semanticTokens.colors['bg.canvas']).toBe('#F5F7FB');
    expect(theme.semanticTokens.colors['bg.surface']).toBe('#FFFFFF');
    expect(theme.semanticTokens.colors['brand.primary']).toBe('brand.600');
  });

  it('configures cohesive defaults for buttons, inputs, modals, and badges', () => {
    const modalBaseStyle =
      typeof theme.components.Modal.baseStyle === 'function'
        ? theme.components.Modal.baseStyle({})
        : theme.components.Modal.baseStyle;

    expect(theme.components.Button.baseStyle.borderRadius).toBe('lg');
    expect(theme.components.Modal.defaultProps.scrollBehavior).toBe('inside');
    expect(modalBaseStyle.dialog.borderRadius).toBe('2xl');
    expect(theme.components.Badge.baseStyle.borderRadius).toBe('md');
    expect(theme.components.Input.defaultProps.focusBorderColor).toBe('brand.500');
  });
});
