import { extendTheme } from '@chakra-ui/react';

const FONT_STACK = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const theme = extendTheme({
  fonts: {
    heading: FONT_STACK,
    body: FONT_STACK,
  },
  colors: {
    brand: {
      50: '#EEF4FC',
      100: '#D6E4F8',
      200: '#ADC9F0',
      300: '#7DA8E6',
      400: '#4782D9',
      500: '#1D5BBF',
      600: '#16489A',
      700: '#113777',
      800: '#0C2756',
      900: '#071836',
    },
    blue: {
      50: '#EEF4FC',
      100: '#D6E4F8',
      200: '#ADC9F0',
      300: '#7DA8E6',
      400: '#4782D9',
      500: '#1D5BBF',
      600: '#16489A',
      700: '#113777',
      800: '#0C2756',
      900: '#071836',
    },
    bitsGold: {
      50: '#FFFBEB',
      100: '#FEF3C7',
      200: '#FDE68A',
      300: '#FCD34D',
      400: '#F59E0B',
      500: '#D69E2E',
      600: '#B7791F',
      700: '#975A16',
      800: '#744210',
      900: '#5F370E',
    },
    bitsCrimson: {
      50: '#FFF5F5',
      100: '#FED7D7',
      500: '#C53030',
      600: '#9B2C2C',
      700: '#742A2A',
    },
  },
  semanticTokens: {
    colors: {
      'bg.canvas': '#F5F7FB',
      'bg.surface': '#FFFFFF',
      'bg.subtle': '#F1F5F9',
      'border.subtle': '#E2E8F0',
      'text.primary': '#0F172A',
      'text.secondary': '#475569',
      'brand.primary': 'brand.600',
      'brand.hover': 'brand.700',
    },
  },
  styles: {
    global: {
      'html, body': {
        bg: 'bg.canvas',
        color: 'text.primary',
        fontFamily: 'body',
      },
      '@media print': {
        'html, body': {
          bg: 'white',
          color: 'black',
        },
      },
    },
  },
  components: {
    Heading: {
      baseStyle: {
        color: 'brand.800',
        letterSpacing: '-0.01em',
      },
    },
    Button: {
      baseStyle: {
        borderRadius: 'lg',
        fontWeight: 'semibold',
        _focusVisible: {
          boxShadow: '0 0 0 3px rgba(29, 91, 191, 0.35)',
        },
      },
    },
    Input: {
      defaultProps: {
        focusBorderColor: 'brand.500',
      },
      variants: {
        outline: {
          field: {
            borderRadius: 'lg',
            borderColor: 'gray.300',
            _hover: {
              borderColor: 'gray.400',
            },
          },
        },
      },
    },
    Select: {
      defaultProps: {
        focusBorderColor: 'brand.500',
      },
      variants: {
        outline: {
          field: {
            borderRadius: 'lg',
            borderColor: 'gray.300',
            _hover: {
              borderColor: 'gray.400',
            },
          },
        },
      },
    },
    Textarea: {
      defaultProps: {
        focusBorderColor: 'brand.500',
      },
      variants: {
        outline: {
          borderRadius: 'lg',
          borderColor: 'gray.300',
        },
      },
    },
    FormLabel: {
      baseStyle: {
        fontWeight: 'semibold',
        color: 'gray.700',
      },
    },
    Badge: {
      baseStyle: {
        borderRadius: 'md',
        fontWeight: 'semibold',
        letterSpacing: '0.02em',
      },
    },
    Menu: {
      baseStyle: {
        list: {
          borderRadius: 'xl',
          boxShadow: 'lg',
          borderColor: 'gray.200',
          py: 1.5,
        },
        item: {
          fontSize: 'sm',
          fontWeight: 'medium',
          _hover: {
            bg: 'brand.50',
            color: 'brand.700',
          },
          _focus: {
            bg: 'brand.50',
            color: 'brand.700',
          },
        },
      },
    },
    Modal: {
      defaultProps: {
        scrollBehavior: 'inside',
      },
      baseStyle: {
        overlay: {
          bg: 'blackAlpha.500',
          backdropFilter: 'blur(2px)',
        },
        dialog: {
          borderRadius: '2xl',
          boxShadow: 'xl',
          overflow: 'hidden',
        },
        header: {
          fontWeight: 'bold',
          borderBottomWidth: '1px',
          borderColor: 'gray.100',
        },
        footer: {
          borderTopWidth: '1px',
          borderColor: 'gray.100',
        },
      },
    },
    Table: {
      variants: {
        simple: {
          th: {
            color: 'gray.600',
            borderColor: 'gray.200',
            letterSpacing: '0.04em',
          },
          td: {
            borderColor: 'gray.100',
          },
        },
      },
    },
  },
});

export default theme;
