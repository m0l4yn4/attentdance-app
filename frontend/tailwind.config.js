/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html','./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Noto Sans Lao', 'sans-serif'],
        mono: ['Space Grotesk','monospace'],
      },
      animation: {
        'fade-up':    'fadeUp .4s ease both',
        'scale-in':   'scaleIn .35s cubic-bezier(.34,1.56,.64,1) both',
        'slide-right':'slideRight .35s ease both',
        'float':      'float 4s ease-in-out infinite',
        'scan':       'scanLine 2.5s linear infinite',
        'shimmer':    'shimmer 3s linear infinite',
        'border-flow':'borderFlow 3s ease-in-out infinite',
        'count-up':   'countUp .5s ease both',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
      keyframes: {
        fadeUp:      {from:{opacity:0,transform:'translateY(20px)'},to:{opacity:1,transform:'translateY(0)'}},
        scaleIn:     {from:{opacity:0,transform:'scale(.92)'},to:{opacity:1,transform:'scale(1)'}},
        slideRight:  {from:{opacity:0,transform:'translateX(-16px)'},to:{opacity:1,transform:'translateX(0)'}},
        float:       {'0%,100%':{transform:'translateY(0)'},'50%':{transform:'translateY(-10px)'}},
        scanLine:    {'0%':{top:'0'},'100%':{top:'100%'}},
        shimmer:     {'0%':{left:'-60%'},'100%':{left:'120%'}},
        borderFlow:  {'0%,100%':{borderColor:'rgba(23,158,143,0.2)'},'50%':{borderColor:'rgba(91,170,178,0.5)'}},
        countUp:     {from:{opacity:0,transform:'translateY(8px)'},to:{opacity:1,transform:'translateY(0)'}},
      },
      colors: {
        'bg-base':  '#E1E8F7',
        'bg-card':  '#FFFFFF',
        'bg-input': '#F4F7FC',
        'bg-hover': '#EAF0FB',
        'brand':    '#179E8F',
      },
      borderRadius: { '2xl':'1rem','3xl':'1.25rem','4xl':'1.5rem' },
    }
  },
  plugins: [],
}
