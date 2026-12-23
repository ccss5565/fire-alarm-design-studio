import { isArea, isCircuit } from '../shared/geometry.ts'
import type { Device, Floor, Route } from '../shared/design.ts'

function Desk({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect x="-35" y="-13" width="70" height="26" rx="2" />
      <rect x="-12" y="-9" width="24" height="4" />
      <rect x="-10" y="2" width="20" height="6" />
      <path d="M-10 16h20v14q0 6-10 6t-10-6z M-11 31h22 M-29 -7h10v12h-10z" />
    </g>
  )
}
function Table({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-63" y="-26" width="126" height="52" rx="16" />
      {[0, 180].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          {[-40, 0, 40].map((i) => (
            <rect key={i} x={i - 10} y="-45" width="20" height="17" rx="6" />
          ))}
          <rect x="-82" y="-10" width="17" height="20" rx="6" />
        </g>
      ))}
    </g>
  )
}
function Door({
  x,
  y,
  flip = false,
  out = false,
}: {
  x: number
  y: number
  flip?: boolean
  out?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} ${out ? 1 : -1})`}>
      <path d="M0 0H39" stroke="white" strokeWidth={11} />
      <path d="M0 0V39A39 39 0 0 0 39 0" stroke="#9ba4b2" strokeWidth={1.5} fill="none" />
      <path d="M0 0V39" stroke="#636f80" strokeWidth={3} />
    </g>
  )
}
export function Architecture({ base }: { base: Floor['base'] }) {
  if (base === 'blank') return null
  const clinic = base === 'clinic'
  const rooms = clinic
    ? [
        'Exam 1',
        'Exam 2',
        'Exam 3',
        'Exam 4',
        'Lab',
        'Consultation',
        'Waiting room',
        'Nurse station',
        'Storage',
      ]
    : [
        'Office 101',
        'Office 102',
        'Meeting 103',
        'Office 104',
        'Break room',
        'Conference',
        'Reception',
        'Open office',
        'IT room',
      ]
  const centers = [165, 352, 545, 740, 930, 195, 445, 715, 937]
  return (
    <g pointerEvents="none" fontFamily="Arial,sans-serif">
      <g fill="none" stroke="#aab3c0" strokeWidth="1.3">
        <path d="M70 60V28M1030 60V28M60 72H30M60 600H30M70 42H1030M43 72V600M63 49l14 -14M1023 49l14 -14M36 79l14 -14M36 607l14 -14" />
        {[260, 440, 650, 835].map((x) => (
          <path key={x} d={`M${x} 62v-30m-6 16l12 -12`} />
        ))}
        <path d="M70 614V645M1030 614V645M70 631H1030M63 638l14 -14M1023 638l14 -14M330 617v24M565 617v24M847 617v24" />
      </g>
      <g stroke="#536075" strokeWidth={6} fill="none" strokeLinejoin="miter">
        <path d="M70 72H1030V600H70Z" strokeWidth={9} />
        <path d="M70 275H1030M70 371H1030M260 72V275M440 72V275M650 72V275M835 72V275M330 371V600M565 371V600M847 371V600" />
        <path d="M70 300v46M1030 300v46" stroke="white" strokeWidth={13} />
      </g>
      <g stroke="#8a97aa" strokeWidth="1.5" fill="none">
        <path d="M70 300h45a45 45 0 0 1-45 45M1030 300h-45a45 45 0 0 0 45 45" />
        {[116, 304, 497, 689, 878].map((x) => (
          <g key={x}>
            <path d={`M${x} 72h95`} stroke="white" strokeWidth={10} />
            <path d={`M${x} 68h95v8h-95z m0 4h95m-47 -4v8`} />
          </g>
        ))}
        {[130, 645, 897].map((x) => (
          <g key={x}>
            <path d={`M${x} 600h94`} stroke="white" strokeWidth={10} />
            <path d={`M${x} 596h94v8h-94z m0 4h94m-47 -4v8`} />
          </g>
        ))}
      </g>
      {[103, 296, 472, 687, 875].map((x) => (
        <Door key={x} x={x} y={275} />
      ))}
      {[280, 514, 618, 895].map((x) => (
        <Door key={x} x={x} flip={x < 550} y={371} out />
      ))}
      <Door x={386} y={600} />
      <Door flip x={464} y={600} />
      <g fill="#f7f9fb" stroke="#bcc4ce" strokeWidth={1.35}>
        {[165, 350, 741].map((x) => (
          <Desk key={x} x={x} y={107} />
        ))}
        <Table x={545} y={144} />
        <Table x={195} y={459} />
        <path d="M850 87h166v97h-24v-76H850Z M862 89v18m26-18v18m26-18v18m26-18v18m26-18v18M999 119h12v22H999z" />
        <rect x="907" y="141" width="44" height="35" rx="12" />
        {[637, 777].map((x) => (
          <g key={x}>
            <Desk x={x} y={462} />
            <Desk x={x} y={432} rotate={180} />
          </g>
        ))}
        <path d="M375 429h108v-21h-91v-9h-17ZM355 498h18v61h-18zM515 498h18v61h-18zM355 518h18m-18 20h18m142-20h18m-18 20h18" />
        {[870, 895, 976].map((x) => (
          <g key={x}>
            <rect x={x} y={405} width="20" height="79" />
            {[420, 435, 450, 465].map((y) => (
              <path key={y} d={`M${x} ${y}h20`} />
            ))}
          </g>
        ))}
        {[
          [95, 97],
          [289, 100],
          [808, 242],
          [102, 565],
          [536, 572],
          [816, 571],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle r="12" />
            <path d="M-6 6Q-10-6 0 0Q-5-12 6-6L0 0Q11-4 6 6L0 0Z" />
          </g>
        ))}
      </g>
      <g fontSize="13" fontWeight="600" letterSpacing=".8" fill="#5f6a7a" textAnchor="middle">
        {rooms.map((name, i) => (
          <text key={name} x={centers[i]} y={i < 5 ? 219 : 515}>
            {name.toUpperCase()}
          </text>
        ))}
      </g>
      <g transform="translate(1067 94)" fill="#536075" textAnchor="middle">
        <text y="-23" fontSize="14" fontWeight="700">
          N
        </text>
        <path d="M0 -15L-9 12L0 6L9 12Z" />
      </g>
    </g>
  )
}
export function SymbolMark({ kind }: { kind: Device['kind'] }) {
  const round = kind === 'S' || kind === 'H'
  return (
    <g fill="white" stroke="#da2634" strokeWidth={2.3}>
      {round ? (
        <circle r={12} />
      ) : (
        <rect x={kind === 'P' ? -19 : -12} y={-11} width={kind === 'P' ? 38 : 24} height={22} rx={1.6} />
      )}
      {(kind === 'HS' || kind === 'V') && (
        <path d="M-5 -14l5 -5 5 5M-5 14l5 5 5 -5" strokeWidth="1.8" fill="none" />
      )}
      <text
        textAnchor="middle"
        fontFamily="Arial,sans-serif"
        fontSize={kind.length === 1 && kind !== 'P' ? 14 : 11}
        fontWeight={700}
        fill="#cd1726"
        stroke="none"
        y="4.5"
      >
        {kind === 'P' ? 'FACP' : kind}
      </text>
    </g>
  )
}
export const colors = {
  NAC: '#08857f',
  SLC: '#3265d8',
  'P-Link': '#7e22ce',
  Room: '#a36012',
  Wall: '#334155',
  Door: '#0f766e',
  Boundary: '#7656b4',
  Corridor: '#0869ab',
  Stair: '#865310',
  Obstacle: '#b91c1c',
  'Restricted path': '#cb3856',
}
export function Line({ route, active = false }: { route: Route; active?: boolean }) {
  const coords = route.points.map((p) => p.x + ',' + p.y).join(' ')
  const room = isArea(route.kind)
  return (
    <g stroke={colors[route.kind]} fill="none" strokeLinejoin="round">
      <polyline points={coords} strokeWidth={15} stroke="transparent" pointerEvents="stroke" />
      {room ? (
        <polygon points={coords} fill={colors[route.kind] + '20'} strokeWidth={active ? 4 : 2} />
      ) : (
        <polyline
          points={coords}
          strokeWidth={active ? 4 : 2.4}
          strokeDasharray={['NAC', 'Restricted path'].includes(route.kind) ? '10 5' : 'none'}
        />
      )}
      {!isCircuit(route) && route.label && (
        <text
          pointerEvents="none"
          x={route.points[0].x + 5}
          y={Math.max(14, route.points[0].y - 6)}
          fontSize="12"
          fontWeight="650"
          fill={colors[route.kind]}
          stroke="white"
          strokeWidth="3"
          paintOrder="stroke"
        >
          {route.label}
        </text>
      )}
      {active &&
        route.points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={5} strokeWidth="2" fill="white" />
        ))}
    </g>
  )
}
export function Preview({ floor }: { floor: Floor }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1100 680">
      <Architecture base={floor.base} />
      {floor.routes.map((r) => (
        <Line key={r.id} route={r} />
      ))}
      {floor.devices.map((d) => (
        <g key={d.id} transform={`translate(${d.at.x} ${d.at.y}) scale(1.3)`}>
          <SymbolMark kind={d.kind} />
        </g>
      ))}
    </svg>
  )
}
