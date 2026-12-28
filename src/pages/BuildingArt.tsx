// Paint the silhouettes first so the building types stay distinct at tile size.
const ink = '#214b46',
  jade = '#377567',
  moss = '#7c9b70',
  gold = '#e3b560',
  paper = '#fff1cb',
  red = '#b35539'

function Pine({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path fill="#685037" d="M-3 1L0-17l-6-8-9-2 10-1 4 4 4-10-1-10 4 10-3 12 4-2 10-9-7 11-7 3L2 1Z" />
      <path
        fill={ink}
        d="M-12-39q3-5 7-4 6-12 13-5 8-2 11 7L6-39Zm-12 11q4-6 9-5 7-8 13 4l-6 3Zm28-2q5-10 12-7 6-4 12 5l-13 3Z"
      />
      <path fill={jade} d="M-10-41q4-5 6-4 5-9 13-3l5 2-12 1Zm-11 10q4-6 10-4l4 2Zm33-6q10-5 14 3Z" />
    </g>
  )
}

function Roof({ x, y, s = 1, warm = false }: { x: number; y: number; s?: number; warm?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path fill={warm ? '#753e2b' : ink} d="M-53 8Q-39 17-23-1h46Q40 16 53 8q-5 10-18 12h-70q-13-2-18-12" />
      <path fill={warm ? '#b35c33' : '#34766f'} d="M-47 12Q-31 9-24-1h48Q32 9 47 12q-30 7-94 0" />
      <path
        fill="none"
        stroke={warm ? '#ebae61' : '#9bc6ae'}
        strokeWidth="1.4"
        d="M-40 12q12-3 17-12m-6 14 11-13m2 13 5-13M0 15V1m16 13L11 1m18 13L18 1m21 11Q28 9 23 0"
        opacity=".65"
      />
      <path
        fill="none"
        stroke={gold}
        strokeWidth="2"
        d="M-28-5q1 5 7 5h42q6 0 7-5M-51 9q11 9 51 8 42 1 51-8"
      />
      <path fill={ink} d="M-39 18h78l-7 6h-64Z" />
      <path fill={gold} d="M-30 20h5v4h-5zm55 0h5v4h-5z" />
    </g>
  )
}

function Steps({ y = 86, s = 1 }: { y?: number; s?: number }) {
  return (
    <g transform={`translate(75 ${y}) scale(${s})`}>
      <path fill="#62827a" d="M-35-12h70l4 6H23l7 9h-60l7-9h-16Z" />
      <path stroke="#f4e6bd" strokeWidth="2.5" d="M-35-11h70M-22-7h44M-24-3h48M-27 1h54" />
    </g>
  )
}
function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path stroke={gold} strokeWidth="2" d="M0 0v23" />
      <rect fill="#cf4b2f" x="-5" y="5" width="10" height="12" rx="4" />
      <path stroke="#ffcb70" strokeWidth="2" d="M-2 8v6" />
    </g>
  )
}

function Retreat() {
  return (
    <>
      <path fill="#7fa197" d="M16 79l11-34 10-4L51 9l16-4 15 7 11 29 11-16 13 7 16 49Z" />
      <path fill="#477a73" d="M21 80l16-39 6 22 9-37L66 5l-3 27 12-12 14 29 14-9 8 16 5-20 17 45Z" />
      <path fill="#234e4c" d="M31 81l18-32 9-6 5-14 10-4 15 9 7 20 13 9 3 18Z" />
      <path fill="#122f34" d="M52 79l6-26 10-11 13-3 10 13 8 27Z" />
      <path stroke={gold} fill="none" strokeWidth="2" d="M54 75l5-21 9-11 12-3 10 14 4 19" />
      <path fill="#7fb7ac" d="M101 45l7-3 4 30 7 6h-14Z" />
      <path fill="#e0f3de" d="M102 45l2-1 6 30 6 4-8-3Z" />
      <Pine x={41} y={61} s={0.84} />
      <Pine x={123} y={72} s={0.74} flip />
      <Steps s={0.83} />
      <Roof x={75} y={44} s={0.55} />
      <path fill="#955037" d="M58 54h4v21h-4zm30 0h4v21h-4z" />
      <Lantern x={54} y={53} />
    </>
  )
}

function Room() {
  return (
    <>
      <Pine x={31} y={79} s={1.23} />
      <Pine x={121} y={76} s={0.8} flip />
      <Steps />
      <path fill="#fff4d5" d="M40 48h70v27H40z" />
      <path fill="#825537" d="M40 49h70v6H40zm1 3h4v24h-4zm24 0h20v24H65zm40 0h4v24h-4z" />
      <path fill={ink} d="M68 58h14v17H68zM49 58h12v11H49zm40 0h12v11H89z" />
      <path stroke={gold} strokeWidth="1.5" d="M55 58v11m40-11v11M49 63h12m28 0h12M75 58v17" />
      <Roof x={75} y={31} />
      <path
        fill={jade}
        d="M22 87l-7-16 10 11-2-16 6 14 7-12-3 12 10-4-7 10zm94 0 5-13 2 9 10-14-5 13 11-5-8 10z"
      />
    </>
  )
}
function Hall() {
  return (
    <>
      <Pine x={26} y={77} s={0.75} />
      <Pine x={124} y={77} s={0.82} flip />
      <Steps />
      <path fill={red} d="M27 46h7v34h-7zm89 0h7v34h-7zM49 32h9v44h-9zm43 0h9v44h-9z" />
      <path fill="#733e28" d="M24 51h102v5H24zm22-18h58v7H46zM24 73h13v7H24zm89 0h13v7h-13z" />
      <Roof x={37} y={39} s={0.55} />
      <Roof x={113} y={39} s={0.55} />
      <path fill="#773f2a" d="M47 30h56v25H47z" />
      <Roof x={75} y={15} s={0.84} />
      <path fill={ink} stroke={gold} d="M61 35h28v14H61z" />
      <path fill={gold} d="M65 39h4v6h-4zm8 0h4v6h-4zm8 0h4v6h-4zM49 57h9v3h-9zm43 0h9v3h-9z" />
      <Lantern x={40} y={52} />
      <Lantern x={110} y={52} />
    </>
  )
}
function Venue() {
  return (
    <>
      <Pine x={23} y={78} s={0.77} />
      <Pine x={127} y={75} s={0.66} flip />
      <Steps />
      <path fill="#914731" d="M41 50h68v25H41zM53 21h44v28H53Z" />
      <path fill={ink} d="M66 59h18v16H66z" />
      <path fill="#ffcd73" d="M59 28h32v11H59zM47 61h13v10H47zm43 0h13v10H90z" />
      <path stroke="#673f30" strokeWidth="2" d="M64 28v11m7-11v11m8-11v11m7-11v11M53 61v10m44-10v10" />
      <Roof x={75} y={12} s={0.67} warm />
      <Roof x={75} y={35} s={1.06} />
      <Lantern x={34} y={53} />
      <Lantern x={116} y={53} />
      <path fill={red} d="M66 62h18v6l-3-2-3 2-3-2-3 2-3-2-3 2Z" />
    </>
  )
}

function Garden() {
  return (
    <>
      <Pine x={32} y={59} s={0.83} />
      <Pine x={112} y={62} s={1.07} flip />
      <path fill="#f7e7bb" d="M51 39h40v22H51Z" />
      <path fill="#775734" d="M51 39h4v22h-4zm13 7h12v15H64zm22-7h4v22h-4z" />
      <Roof x={70} y={29} s={0.56} warm />
      <path fill="#96723f" d="M14 82l21-23h76l26 22-19 7H33Z" />
      <path stroke="#e5c886" strokeWidth="3.5" d="M35 59h76M20 71h105M23 84h106" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(75 ${58 + 13 * i}) scale(${0.72 + 0.16 * i})`}>
          {[-40, -20, 0, 20, 40].map((x, j) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <path fill={jade} d="M0 0q-8-1-10-13 8 1 10 9 2-8 10-10Q10-2 0 0" />
              <path fill={moss} d="M0-1q-11 0-12-7Q-6-8 0-1m0 0q6-8 12-7Q11-1 0-1" />
              <circle cy="-12" r="3.8" fill={(i + j) % 2 ? '#efb846' : '#c45036'} />
            </g>
          ))}
        </g>
      ))}
    </>
  )
}
function Portal() {
  return (
    <>
      <Steps s={1.26} />
      <circle cx="75" cy="44" r="35" fill="#326c66" stroke={ink} strokeWidth="3" />
      <circle cx="75" cy="44" r="31" fill="#1b5557" stroke={gold} strokeWidth="2.5" />
      <circle cx="75" cy="44" r="26" fill="#5db7a7" stroke="#9cd8b1" strokeWidth="2" />
      <path
        fill="#c9f4df"
        d="M75 22q21 6 19 24-4-14-19-15-17 0-19 18-3-19 19-27Zm-17 28q12 20 34 1-4 16-19 14-11-2-15-15Z"
      />
      <path fill={paper} d="M75 27l4 13 13 4-13 4-4 13-4-13-13-4 13-4Z" />
      <path fill={gold} stroke={ink} d="M75 1l7 10-7 10-7-10ZM31 44l10-6 9 6-9 6zm69 0 9-6 10 6-10 6z" />
      <path fill={ink} d="M22 78l4-25 5-5 4 7 2 23zm91 0 3-23 4-7 5 5 3 25Z" />
      <path stroke={gold} strokeWidth="2" d="M25 59h10m80 0h10M24 70h12m78 0h12" />
    </>
  )
}
function Stele() {
  return (
    <>
      <Pine x={43} y={79} s={1.13} />
      <Pine x={107} y={79} s={0.76} flip />
      <path fill="#365c59" d="M52 73V23L73 9l23 10 4 6v48l8 4v7H43v-7Z" />
      <path fill="#78968b" d="M52 74V23L73 9l19 11v54Z" />
      <path fill="#254847" stroke="#c6c094" strokeWidth="2" d="M58 69V25l15-10 13 9v45Z" />
      <path
        stroke={gold}
        strokeWidth="2.5"
        fill="none"
        d="M65 26h14M72 29l-5 8 6 4 5-10-7 2m-6 15 10-4 3 5-8 3-4 6 11-2-7 8"
      />
      <path stroke="#acb5a0" strokeWidth="4" d="M48 75h54M43 81h65" />
    </>
  )
}
function Plot() {
  return (
    <>
      <Pine x={26} y={66} s={0.92} />
      <Pine x={122} y={63} s={0.61} flip />
      <path fill="#a6b376" stroke="#7e955a" d="M18 70l51-25 65 18-49 26Z" />
      <path stroke={paper} fill="none" strokeDasharray="5 4" d="M30 69l40-19 52 14-38 20Z" />
      <path fill="#836039" d="M72 66V13h5v53zM28 72V53h4v19zm56 13V68h4v17zm35-18V50h4v17z" />
      <path fill={red} d="M77 15c10-6 15 9 33 3l-8 9 5 9c-14 6-19-9-30-3Z" />
      <path fill={gold} d="M85 20l5 6-5 4-5-6Z" />
    </>
  )
}

const views: Record<string, () => React.JSX.Element> = {
  cave: Retreat,
  room: Room,
  hall: Hall,
  venue: Venue,
  garden: Garden,
  stele: Stele,
  portal: Portal,
  plot: Plot,
}
export function BuildingArt({ kind }: { kind: string }) {
  const Scene = Object.hasOwn(views, kind) ? views[kind] : Plot
  return (
    <svg
      className="buildingArt"
      viewBox="0 0 150 100"
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <circle cx="108" cy="27" r="16" fill="#f0c279" opacity=".58" />
      <path
        fill="#8aaea1"
        opacity=".31"
        d="M1 65l16-18 7 1 21-31 12 11 19 22 10-9 8 2 13-16 9 2 6-6 27 41-64 6Z"
      />
      <path fill="#7ca398" opacity=".4" d="M2 73l13-13 9 1 12-16 6 2 6-8 27 22 28-12 7 3 19-15 20 35Z" />
      <path fill="#9eb996" d="M4 80l19-10 28 1 27-7 44 5 24 11-14 1 6 3-35 2 18 3-47 3-55-5 10-4Z" />
      <path fill="#688d7e" d="M11 82l18-6 100 2 9 3-29 4-32-2-18 4-36-3Z" />
      <Scene />
      <path fill="#3b6961" d="M9 81l6-9 6-3 5 4 4 8-15 2Zm109 4 5-10 9-3 9 10-9 3Z" />
      <path fill="#779990" d="M11 79l4-7 6-3-3 7zm111 1 1-5 9-3-4 6Z" />
      <path fill="#69978d" opacity=".7" d="M10 88l50 2-31 1Zm68 5 61-5-15 4Zm-41 2 65-1-28 3Z" />
    </svg>
  )
}
