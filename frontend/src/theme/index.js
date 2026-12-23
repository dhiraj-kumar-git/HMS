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
      'bg.canvas': '#EFF3F8',
      'bg.surface': '#FFFFFF',
      'bg.subtle': '#F8FAFC',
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
        size: 'sm',
      },
      variants: {
        outline: {
          field: {
            bg: 'white',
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
        size: 'sm',
      },
      variants: {
        outline: {
          field: {
            bg: 'white',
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
        size: 'sm',
      },
      variants: {
        outline: {
          bg: 'white',
          borderRadius: 'lg',
          borderColor: 'gray.300',
        },
      },
    },
    FormLabel: {
      baseStyle: {
        fontSize: 'xs',
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: '0.03em',
        color: 'gray.600',
        mb: 1,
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
            bg: '#F8FAFC',
            color: 'brand.800',
            borderBottomWidth: '2px',
            borderColor: 'brand.100',
            letterSpacing: '0.04em',
            fontSize: '11px',
            fontWeight: 'bold',
            py: 3,
          },
          td: {
            borderColor: 'gray.100',
            fontSize: 'sm',
          },
        },
      },
    },
  },
});

export default theme;
