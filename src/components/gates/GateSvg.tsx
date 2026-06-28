import React from 'react';
import type { ComponentType } from '../../core/circuit/netlist';

interface GateSvgProps {
  type: ComponentType;
  value: number;
  label: string;
  theme: 'dark' | 'light';
  fontSize?: number;
}

export const GateSvg: React.FC<GateSvgProps> = ({
  type,
  value,
  label,
  theme,
  fontSize = 11,
}) => {
  const isDark = theme === 'dark';
  const isActive = value === 1;

  // Curated color palette
  const activeColor = '#10b981'; // Emerald 500
  const activeBg = 'rgba(16, 185, 129, 0.15)';

  const inactiveColor = isDark ? '#475569' : '#94a3b8'; // Slate 600 / Slate 400
  const inactiveBg = isDark ? '#1e293b' : '#f8fafc'; // Slate 800 / Slate 50
  const inactiveBorder = isDark ? '#334155' : '#cbd5e1'; // Slate 700 / Slate 300

  const strokeColor = isActive ? activeColor : isDark ? '#94a3b8' : '#334155';
  const fillColor = isActive ? activeBg : inactiveBg;
  const strokeWidth = 2.5;

  // Glow filter
  const filterId = `glow-${type}-${isActive}`;

  const renderFilter = () => (
    <defs>
      <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={isActive ? '4' : '0'} result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
  );

  const renderLabel = (
    x: number,
    y: number,
    anchor: 'middle' | 'start' | 'end' = 'middle',
    lblFontSize = fontSize
  ) => {
    if (!label) return null;
    return (
      <text
        x={x}
        y={y}
        textAnchor={anchor}
        className={`font-semibold select-none ${
          isDark ? 'fill-slate-300' : 'fill-slate-700'
        }`}
        style={{ fontSize: `${lblFontSize}px` }}
      >
        {label}
      </text>
    );
  };

  switch (type) {
    case 'input': {
      // Input switch: A modern rounded pill badge containing the variable name and value
      return (
        <g cursor="pointer">
          {renderFilter()}
          {/* Outer Ring */}
          <rect
            x="-45"
            y="-18"
            width="45"
            height="36"
            rx="6"
            fill={fillColor}
            stroke={isActive ? activeColor : inactiveBorder}
            strokeWidth={strokeWidth}
            filter={`url(#${filterId})`}
            className="transition-all duration-200"
          />
          {/* Divider */}
          <line
            x1="-18"
            y1="-18"
            x2="-18"
            y2="18"
            stroke={isActive ? activeColor : inactiveBorder}
            strokeWidth={1.5}
            className="transition-all duration-200"
          />
          {/* Label (e.g. A) */}
          <text
            x="-31"
            y="5"
            textAnchor="middle"
            className={`font-bold select-none ${isDark ? 'fill-slate-200' : 'fill-slate-800'}`}
            style={{ fontSize: '13px' }}
          >
            {label || 'IN'}
          </text>
          {/* Value (0 or 1) */}
          <text
            x="-9"
            y="5"
            textAnchor="middle"
            className={`font-mono font-bold select-none ${
              isActive ? 'fill-emerald-400' : isDark ? 'fill-slate-400' : 'fill-slate-500'
            }`}
            style={{ fontSize: '13px' }}
          >
            {value}
          </text>
          {/* Connection terminal pin dot */}
          <circle cx="0" cy="0" r="3" fill={strokeColor} />
        </g>
      );
    }

    case 'output': {
      // Output Pin: A circular indicator containing the final value
      return (
        <g>
          {renderFilter()}
          <circle
            cx="18"
            cy="0"
            r="18"
            fill={fillColor}
            stroke={isActive ? activeColor : inactiveBorder}
            strokeWidth={strokeWidth}
            filter={`url(#${filterId})`}
            className="transition-all duration-200"
          />
          <text
            x="18"
            y="5"
            textAnchor="middle"
            className={`font-mono font-bold select-none ${
              isActive ? 'fill-emerald-400' : isDark ? 'fill-slate-400' : 'fill-slate-500'
            }`}
            style={{ fontSize: '14px' }}
          >
            {value}
          </text>
          {/* Label above or below Output */}
          {label && (
            <text
              x="18"
              y="-24"
              textAnchor="middle"
              className={`font-bold select-none ${isDark ? 'fill-slate-200' : 'fill-slate-800'}`}
              style={{ fontSize: '13px' }}
            >
              {label}
            </text>
          )}
          {/* Input pin connection dot */}
          <circle cx="0" cy="0" r="3" fill={strokeColor} />
        </g>
      );
    }

    case 'constant': {
      // Constant box (0 or 1)
      return (
        <g>
          <rect
            x="-30"
            y="-15"
            width="30"
            height="30"
            rx="4"
            fill={fillColor}
            stroke={isActive ? activeColor : inactiveBorder}
            strokeWidth={strokeWidth}
          />
          <text
            x="-15"
            y="5"
            textAnchor="middle"
            className={`font-mono font-bold select-none ${
              isActive ? 'fill-emerald-400' : 'fill-slate-500'
            }`}
            style={{ fontSize: '14px' }}
          >
            {label}
          </text>
          <circle cx="0" cy="0" r="3" fill={strokeColor} />
        </g>
      );
    }

    case 'not': {
      return (
        <g>
          {renderFilter()}
          {/* Triangle Body */}
          <path
            d="M -30 -12 L -10 0 L -30 12 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          {/* Inversion Bubble */}
          <circle
            cx="-6"
            cy="0"
            r="4"
            fill={isDark ? '#1e293b' : '#ffffff'}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          {/* Output Tail wire */}
          <line
            x1="-2"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          {renderLabel(-20, -18)}
          {/* Connection dots */}
          <circle cx="-30" cy="0" r="2.5" fill={inactiveColor} />
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'and': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -45 -20 L -25 -20 A 20 20 0 0 1 -25 20 L -45 20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <line
            x1="-5"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {renderLabel(-30, -26)}
          {/* Connection terminal dots */}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'or': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -45 -20 C -35 -20 -25 -15 -5 0 C -25 15 -35 20 -45 20 C -40 10 -40 -10 -45 -20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <line
            x1="-5"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {renderLabel(-30, -26)}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'nand': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -48 -20 L -28 -20 A 20 20 0 0 1 -28 20 L -48 20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <circle
            cx="-6"
            cy="0"
            r="4"
            fill={isDark ? '#1e293b' : '#ffffff'}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <line
            x1="-2"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {renderLabel(-33, -26)}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'nor': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -48 -20 C -38 -20 -28 -15 -9 0 C -28 15 -38 20 -48 20 C -43 10 -43 -10 -48 -20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <circle
            cx="-7"
            cy="0"
            r="4"
            fill={isDark ? '#1e293b' : '#ffffff'}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <line
            x1="-3"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {renderLabel(-33, -26)}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'xor': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -40 -20 C -30 -20 -20 -15 0 0 C -20 15 -30 20 -40 20 C -35 10 -35 -10 -40 -20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          {/* Extra curve line on back */}
          <path
            d="M -45 -20 C -40 -10 -40 10 -45 20"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          {renderLabel(-28, -26)}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    case 'xnor': {
      return (
        <g>
          {renderFilter()}
          <path
            d="M -43 -20 C -33 -20 -23 -15 -7 0 C -23 15 -33 20 -43 20 C -38 10 -38 -10 -43 -20 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <path
            d="M -48 -20 C -43 -10 -43 10 -48 20"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <circle
            cx="-5"
            cy="0"
            r="4"
            fill={isDark ? '#1e293b' : '#ffffff'}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            className="transition-all duration-200"
          />
          <line
            x1="-1"
            y1="0"
            x2="0"
            y2="0"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
          {renderLabel(-30, -26)}
          <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
        </g>
      );
    }

    default:
      return null;
  }
};
