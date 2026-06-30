import React from 'react';
import type { ComponentType } from '../../core/circuit/netlist';
import { useCircuitStore } from '../../store/useCircuitStore';

interface GateSvgProps {
  type: ComponentType;
  value: number;
  label: string;
  theme: 'dark' | 'light';
  fontSize?: number;
  facing?: 'east' | 'west' | 'south' | 'north';
}

export const GateSvg: React.FC<GateSvgProps> = ({
  type,
  value,
  label,
  theme,
  fontSize = 11,
  facing,
}) => {
  const { gateFacing } = useCircuitStore();
  const isDark = theme === 'dark';
  const isActive = value === 1;

  const activeColor = '#10b981';
  const activeBg = 'rgba(16, 185, 129, 0.15)';
  const inactiveBg = isDark ? '#1e293b' : '#f8fafc';
  const inactiveBorder = isDark ? '#334155' : '#cbd5e1';
  const strokeColor = isActive ? activeColor : isDark ? '#94a3b8' : '#334155';
  const fillColor = isActive ? activeBg : inactiveBg;
  const strokeWidth = 2.5;

  const filterId = `glow-${type}-${Math.random().toString(36).slice(2,6)}`;

  const renderFilter = () => (
    <defs>
      <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={isActive ? '4' : '0'} result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
  );

  const renderLabel = (x: number, y: number, anchor: 'middle' | 'start' | 'end' = 'middle', lblFontSize = fontSize) => {
    if (!label) return null;
    return (
      <text
        x={x} y={y}
        textAnchor={anchor}
        className={`font-semibold select-none ${isDark ? 'fill-slate-300' : 'fill-slate-700'}`}
        style={{ fontSize: `${lblFontSize}px` }}
      >
        {label}
      </text>
    );
  };

  // Resolve rotation angle from facing
  const resolvedFacing = facing || gateFacing;
  let angle = 0;
  if (resolvedFacing === 'west') angle = 180;
  else if (resolvedFacing === 'south') angle = 90;
  else if (resolvedFacing === 'north') angle = 270;

  // Wrap entire gate body in rotation group so terminal dots also rotate
  const withRotation = (content: React.ReactNode) => (
    <g transform={`rotate(${angle})`}>{content}</g>
  );

  switch (type) {
    case 'input': {
      return (
        <g cursor="pointer">
          {renderFilter()}
          {/* Label does NOT rotate (always readable) */}
          <text
            x="-15" y="-22"
            textAnchor="middle"
            className={`font-extrabold select-none ${theme === 'dark' ? 'fill-blue-400' : 'fill-blue-600'}`}
            style={{ fontSize: '12px' }}
          >
            {label}
          </text>
          {withRotation(<>
            {/* Square Pin Body */}
            <rect x="-30" y="-15" width="30" height="30" rx="8"
              fill={fillColor}
              stroke={isActive ? activeColor : inactiveBorder}
              strokeWidth={strokeWidth}
              filter={`url(#${filterId})`}
              className="transition-all duration-200"
            />
            {/* Value */}
            <text x="-15" y="5" textAnchor="middle"
              className={`font-mono font-extrabold select-none ${isActive ? 'fill-emerald-400' : isDark ? 'fill-slate-400' : 'fill-slate-500'}`}
              style={{ fontSize: '14px' }}
            >
              {value}
            </text>
            {/* Output terminal dot (east = right side = x:0) */}
            <circle cx="0" cy="0" r="3.5" fill={strokeColor} />
          </>)}
        </g>
      );
    }

    case 'output': {
      return (
        <g>
          {renderFilter()}
          {/* Label does NOT rotate */}
          {label && (
            <text x="18" y="-24" textAnchor="middle"
              className={`font-bold select-none ${isDark ? 'fill-slate-200' : 'fill-slate-800'}`}
              style={{ fontSize: '13px' }}
            >
              {label}
            </text>
          )}
          {withRotation(<>
            <circle cx="18" cy="0" r="18"
              fill={fillColor}
              stroke={isActive ? activeColor : inactiveBorder}
              strokeWidth={strokeWidth}
              filter={`url(#${filterId})`}
              className="transition-all duration-200"
            />
            <text x="18" y="5" textAnchor="middle"
              className={`font-mono font-bold select-none ${isActive ? 'fill-emerald-400' : isDark ? 'fill-slate-400' : 'fill-slate-500'}`}
              style={{ fontSize: '14px' }}
            >
              {value}
            </text>
            {/* Input terminal dot (east = left side = x:0) */}
            <circle cx="0" cy="0" r="3" fill={strokeColor} />
          </>)}
        </g>
      );
    }

    case 'constant': {
      return (
        <g>
          {withRotation(<>
            <rect x="-30" y="-15" width="30" height="30" rx="4"
              fill={fillColor}
              stroke={isActive ? activeColor : inactiveBorder}
              strokeWidth={strokeWidth}
            />
            <text x="-15" y="5" textAnchor="middle"
              className={`font-mono font-bold select-none ${isActive ? 'fill-emerald-400' : 'fill-slate-500'}`}
              style={{ fontSize: '14px' }}
            >
              {label}
            </text>
            <circle cx="0" cy="0" r="3" fill={strokeColor} />
          </>)}
        </g>
      );
    }

    case 'not': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            {/* Triangle Body */}
            <path d="M -30 -12 L -10 0 L -30 12 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            {/* Inversion Bubble */}
            <circle cx="-6" cy="0" r="4"
              fill={isDark ? '#1e293b' : '#ffffff'} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            {/* Output tail */}
            <line x1="-2" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            {/* Terminals */}
            <circle cx="-30" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-20, -18)}
        </g>
      );
    }

    case 'and': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -45 -20 L -25 -20 A 20 20 0 0 1 -25 20 L -45 20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-5" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            {/* Input stubs */}
            <line x1="-45" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-45" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            {/* Terminal dots */}
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-35, -26)}
        </g>
      );
    }

    case 'or': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -45 -20 C -35 -20 -25 -15 -5 0 C -25 15 -35 20 -45 20 C -40 10 -40 -10 -45 -20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-5" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-43" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-43" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-35, -26)}
        </g>
      );
    }

    case 'nand': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -48 -20 L -28 -20 A 20 20 0 0 1 -28 20 L -48 20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <circle cx="-6" cy="0" r="4"
              fill={isDark ? '#1e293b' : '#ffffff'} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-2" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-48" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-48" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-38, -26)}
        </g>
      );
    }

    case 'nor': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -48 -20 C -38 -20 -28 -15 -9 0 C -28 15 -38 20 -48 20 C -43 10 -43 -10 -48 -20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <circle cx="-7" cy="0" r="4"
              fill={isDark ? '#1e293b' : '#ffffff'} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-3" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-46" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-46" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-38, -26)}
        </g>
      );
    }

    case 'xor': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -40 -20 C -30 -20 -20 -15 0 0 C -20 15 -30 20 -40 20 C -35 10 -35 -10 -40 -20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <path d="M -45 -20 C -40 -10 -40 10 -45 20"
              fill="none" stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-38" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-38" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-30, -26)}
        </g>
      );
    }

    case 'xnor': {
      return (
        <g>
          {renderFilter()}
          {withRotation(<>
            <path d="M -43 -20 C -33 -20 -23 -15 -7 0 C -23 15 -33 20 -43 20 C -38 10 -38 -10 -43 -20 Z"
              fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <path d="M -48 -20 C -43 -10 -43 10 -48 20"
              fill="none" stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <circle cx="-5" cy="0" r="4"
              fill={isDark ? '#1e293b' : '#ffffff'} stroke={strokeColor} strokeWidth={strokeWidth}
              className="transition-all duration-200"
            />
            <line x1="-1" y1="0" x2="0" y2="0" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-41" y1="-10" x2="-50" y2="-10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <line x1="-41" y1="10" x2="-50" y2="10" stroke={strokeColor} strokeWidth={strokeWidth} />
            <circle cx="0" cy="0" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="-10" r="2.5" fill={strokeColor} />
            <circle cx="-50" cy="10" r="2.5" fill={strokeColor} />
          </>)}
          {renderLabel(-35, -26)}
        </g>
      );
    }

    default:
      return null;
  }
};
