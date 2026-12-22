const nucleus = [
  [-20, -18, 14, 0],
  [2, -23, 15, 1],
  [22, -10, 15, 0],
  [21, 15, 14, 1],
  [-6, 22, 16, 0],
  [-24, 6, 14, 1],
  [-3, -4, 17, 0],
  [9, 6, 12, 1],
]

export default function Artwork() {
  return (
    <svg viewBox="0 0 510 350" className="art" aria-hidden="true" fill="none">
      <defs>
        <radialGradient id="halo">
          <stop stopColor="#59c9fd" stopOpacity=".45" />
          <stop offset="1" stopColor="#247fb4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gold" cx=".31" cy=".23" r=".82">
          <stop stopColor="#ffffde" />
          <stop offset=".4" stopColor="#ffcd72" />
          <stop offset=".8" stopColor="#eb813e" />
          <stop offset="1" stopColor="#aa4a32" />
        </radialGradient>
        <radialGradient id="blue" cx=".3" cy=".23" r=".82">
          <stop stopColor="white" />
          <stop offset=".36" stopColor="#93e6ff" />
          <stop offset=".78" stopColor="#489edb" />
          <stop offset="1" stopColor="#1c5084" />
        </radialGradient>
        <linearGradient id="orbit" x2=".9" y2=".4">
          <stop stopColor="#ebfcff" />
          <stop offset=".5" stopColor="#82cce7" stopOpacity=".45" />
          <stop offset="1" stopColor="#e5fbff" />
        </linearGradient>
        <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <g transform="translate(265 175)">
        <circle r="210" fill="url(#halo)" />
        <g stroke="#8aceec" strokeWidth=".8">
          <circle r="147" opacity=".36" strokeDasharray="2 5" />
          <circle r="121" opacity=".22" />
          <circle r="84" opacity=".3" strokeDasharray="1 4" />
          <path d="M-204 0H204M0-172V172" strokeDasharray="4 6" opacity=".34" />
          {Array.from({ length: 60 }, (_, i) => (
            <path
              key={i}
              d={i % 5 ? 'M0-150v4' : 'M0-154v10'}
              transform={`rotate(${i * 6})`}
              opacity={i % 5 ? 0.35 : 0.8}
            />
          ))}
        </g>
        <g className="orbits">
          {[-12, 48, 108].map((angle, i) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <ellipse
                rx="167"
                ry="56"
                stroke={i === 0 ? '#ffce83' : 'url(#orbit)'}
                strokeWidth="2"
              />
              <ellipse rx="173" ry="62" stroke="#c7ecff" strokeWidth=".65" opacity=".42" />
            </g>
          ))}
          {nucleus.map(([x, y, r, warm], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={warm ? 'url(#gold)' : 'url(#blue)'} />
          ))}
          {[
            [148, -52],
            [-137, 57],
            [23, -150],
            [-42, 159],
            [108, 61],
          ].map(([x, y], i) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <circle
                r="12"
                fill={i % 2 ? '#82d8ff' : '#ffb340'}
                filter="url(#glow)"
                opacity=".6"
              />
              <circle r={i % 2 ? 7 : 9} fill={i % 2 ? 'url(#blue)' : 'url(#gold)'} />
            </g>
          ))}
        </g>
      </g>
      {[
        [72, 84],
        [440, 255],
      ].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${i * 95 - 15})`} opacity=".55">
          <path
            d="M-21-12L0-24L21-12V12L0 24L-21 12ZM21-12L44-25M-21 12L-43 24M0 24V48"
            stroke="#94d9f7"
            strokeWidth="1.4"
          />
          {[
            [0, -24],
            [21, -12],
            [-21, 12],
            [0, 24],
            [44, -25],
            [-43, 24],
            [0, 48],
          ].map(([a, b]) => (
            <circle key={a + ':' + b} cx={a} cy={b} r={b === 24 ? 5 : 3} fill="#a6dff7" />
          ))}
        </g>
      ))}
      {[
        [117, 260],
        [400, 52],
        [461, 155],
        [165, 42],
        [75, 182],
        [352, 308],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={`translate(${x} ${y})`}
          d="M-5 0H5M0-5V5"
          stroke="#ffd189"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  )
}
