export const brickColor = (hp, maxHp) => {
    const ratio = maxHp > 0 ? Math.min(1, hp / Math.max(1, maxHp)) : 1;
    // Curated sleek dark-metallic / jewel palette by HP tier
    if (hp <= 2) return { fill: '#0c4a6e', top: '#0284c7', lip: '#082f49', stroke: '#38bdf8', bar: '#7dd3fc' };
    if (hp <= 5) return { fill: '#115e59', top: '#0d9488', lip: '#042f2e', stroke: '#2dd4bf', bar: '#5eead4' };
    if (hp <= 10) return { fill: '#065f46', top: '#059669', lip: '#022c22', stroke: '#34d399', bar: '#6ee7b7' };
    if (hp <= 18) return { fill: '#3730a3', top: '#4f46e5', lip: '#1e1b4b', stroke: '#818cf8', bar: '#a5b4fc' };
    if (hp <= 30) return { fill: '#831843', top: '#be185d', lip: '#500724', stroke: '#f472b6', bar: '#f9a8d4' };
    if (hp <= 50) return { fill: '#92400e', top: '#d97706', lip: '#451a03', stroke: '#fbbf24', bar: '#fde68a' };
    return ratio > 0.5
      ? { fill: '#991b1b', top: '#dc2626', lip: '#450a0a', stroke: '#f87171', bar: '#fca5a5' }
      : { fill: '#9a3412', top: '#ea580c', lip: '#431407', stroke: '#fb923c', bar: '#fdba74' };
  };

export const orbMeta = {
    dmg2:   { label: '2×',  col: '#f97316', ring: '#fed7aa', text: '2× DANNO · 3 OND.' },
    splash: { label: '◎',   col: '#a855f7', ring: '#e9d5ff', text: 'SPLASH · 3 OND.' },
    aim:    { label: '⌖',   col: '#eab308', ring: '#fef08a', text: 'MIRA · 5 PROSSIME OND.' },
    ghost: { label: 'Fantasma', col: '#c4b5fd', ring: '#ede9fe' },
    perm1:  { label: '+1',  col: '#22c55e', ring: '#bbf7d0', text: '➕ +1 PALLINA FISSA' }
  };

