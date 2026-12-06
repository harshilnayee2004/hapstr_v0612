/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
            /* Shared design tokens (src/styles/design-tokens.css) */
            ds: {
              bg: 'var(--ds-bg)',
              surface: 'var(--ds-surface)',
              'surface-2': 'var(--ds-surface-2)',
              border: 'var(--ds-border)',
              divider: 'var(--ds-divider)',
              'text-1': 'var(--ds-text-1)',
              'text-2': 'var(--ds-text-2)',
              'text-3': 'var(--ds-text-3)',
              'icon-muted': 'var(--ds-icon-muted)',
              emphasis: 'var(--ds-emphasis)',
              'emphasis-tint': 'var(--ds-emphasis-tint)',
              'emphasis-on-tint': 'var(--ds-emphasis-on-tint)',
              success: 'var(--ds-success)',
              warn: 'var(--ds-warn)',
              error: 'var(--ds-error)',
              hero: 'var(--ds-hero)',
            },
            folder: {
              tab: 'hsl(var(--folder-tab))',
              back: 'hsl(var(--folder-back))',
              front: 'hsl(var(--folder-front))',
              paper: 'hsl(var(--folder-paper))',
              ink: 'hsl(var(--folder-ink))',
              label: 'hsl(var(--folder-label))',
              status: 'hsl(var(--folder-status))',
            },
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)']
  		},
  		boxShadow: {
  			'ds-1': 'var(--ds-shadow-1)',
  			'ds-2': 'var(--ds-shadow-2)',
  		},
  		transitionTimingFunction: {
  			'ds-out': 'cubic-bezier(0.22, 1, 0.36, 1)',
  			'ds-in': 'cubic-bezier(0.4, 0, 1, 1)',
  			'ds-std': 'cubic-bezier(0.4, 0, 0.2, 1)',
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			},
  			'partner-marquee': {
  				from: { transform: 'translateX(0)' },
  				to: { transform: 'translateX(-50%)' },
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'partner-marquee': 'partner-marquee 50s linear infinite',
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
