const colors = [
  "#e4ebf6",
  "#22d3ee",
  "#ef675e",
  "#829dbb",
  "#fbbf24",
  "#a78bfa",
  "#76e3c8",
];
function Vehicle({
  x = 0,
  y = 0,
  angle = 0,
  index = 0,
  bike = false,
}: {
  x?: number;
  y?: number;
  angle?: number;
  index?: number;
  bike?: boolean;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ") rotate(" + angle + ")"}>
      {bike ? (
        <>
          <rect x="-14" y="-3" width="28" height="6" rx="3" fill="#030b16" />
          <rect
            x="-8"
            y="-5"
            width="16"
            height="10"
            rx="5"
            fill={colors[index % 7]}
          />
          <path d="M7 -8V8" stroke="#acbdd1" strokeWidth="3" />
          <circle r="4" fill="#25354a" />
        </>
      ) : (
        <>
          <rect x="-19" y="-9" width="40" height="21" fill="#02091788" rx="6" />
          <rect
            x="-20"
            y="-10"
            width="40"
            height="20"
            fill={colors[index % 7]}
            rx="6"
          />
          <path d="M-14 -7L-10 -8H8L14 -6V6L8 8H-10L-14 7Z" fill="#0f2036" />
          <rect
            x="-9"
            y="-6"
            width="15"
            height="12"
            rx="2"
            fill={colors[index % 7]}
          />
          <path d="M19 -7v4m0 6v4" stroke="#fff" strokeWidth="2" />
          <path d="M-19 -7v4m0 6v4" stroke="#c21840" strokeWidth="2" />
        </>
      )}
    </g>
  );
}
function Block({
  x,
  y,
  w,
  h,
  name,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
}) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <rect width={w} height={h} rx="11" fill="#1d3548" stroke="#354962" />
      <rect
        x="10"
        y="10"
        width={w - 20}
        height={h - 20}
        rx="6"
        fill="#263e55"
        stroke="#3f556a"
      />
      <path d="M21 26h25m5 0h11" stroke="#465e74" strokeWidth="10" />
      <text
        x={w / 2}
        y={h / 2 + 7}
        fontSize={15}
        textAnchor="middle"
        fill="#b8cadd"
      >
        {name}
      </text>
    </g>
  );
}
function Trees({ y }: { y: number }) {
  return Array.from({ length: 17 }, (_, i) => (
    <g key={i} transform={"translate(" + (154 + i * 34) + " " + y + ")"}>
      <circle r="12" fill="#123632" />
      <circle cx="-3" cy="-3" r="9" fill="#215446" />
      <circle cx="-5" cy="-6" r="5" fill="#2c6c57" />
    </g>
  ));
}
export function LaneScene({
  online,
  util,
  event,
}: {
  online: boolean;
  util: number;
  event: string;
}) {
  const exit = /exit|departure/i.test(event);
  return (
    <svg
      viewBox="0 0 760 386"
      className="scene"
      role="img"
      aria-label="Illustration of lane entrance, parking spaces and ESP32 controller"
    >
      <rect width="760" height="386" fill="#102638" />
      <path d="M66 0V386M65 196H760" stroke="#435069" strokeWidth="108" />
      <path d="M66 0V386M65 196H760" stroke="#233147" strokeWidth="96" />
      <path
        d="M66 0V386M132 196H760"
        stroke="#b1becf"
        strokeWidth="2"
        strokeDasharray="15 14"
      />
      <text transform="translate(49 358) rotate(-90)" className="roadText">
        MAIN ROAD
      </text>
      <text x="335" y="223" className="roadText">
        SIDE LANE →
      </text>
      <Vehicle x={44} y={79} angle={90} />
      <Vehicle x={89} y={294} angle={-90} index={2} />
      <Block x={145} y={15} w={150} h={99} name="JUNCTION" />
      <Trees y={365} />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 344 + (i % 6) * 61,
          y = i < 6 ? 108 : 283,
          busy = i < Math.round(util * 0.12);
        return (
          <g key={i}>
            <rect
              x={x - 23}
              y={y - 30}
              width="46"
              height="60"
              fill={busy ? "#203145" : "#123f39"}
              stroke={busy ? "#63768e" : "#22c55e"}
              rx="5"
              strokeDasharray={busy ? "0" : "5 4"}
            />
            {busy ? (
              <Vehicle
                x={x}
                y={y}
                angle={i < 6 ? 90 : -90}
                index={i}
                bike={i % 4 === 2}
              />
            ) : (
              <text x={x - 5} y={y + 6} fill="#4ade80" fontSize="18">
                P
              </text>
            )}
          </g>
        );
      })}
      <rect
        x="327"
        y="19"
        width="328"
        height="39"
        rx="6"
        fill="#08121c"
        stroke="#335269"
      />
      <text x="491" y="44" fill="#a6bdd3" textAnchor="middle" fontSize="14">
        PARKING BAYS · ILLUSTRATION
      </text>
      {[174, 693].map((x, i) => (
        <g key={x}>
          <path
            d={"M" + x + " 135V257"}
            stroke={online ? "#22d3ee" : "#94a3b8"}
            strokeWidth="3"
            strokeDasharray="5 3"
            className={online ? "dash" : ""}
          />
          <circle cx={x} cy="135" r="7" fill={online ? "#22d3ee" : "#94a3b8"} />
          <text x={x} y="279" textAnchor="middle" fontSize="13" fill="white">
            {i ? "EXIT" : "ENTRY"}
          </text>
        </g>
      ))}
      <rect
        x="194"
        y="294"
        width="113"
        height="44"
        fill="#081421"
        stroke="#22d3ee"
        rx="7"
      />
      <text x="205" y="322" fill="white" fontSize="16">
        ESP32
      </text>
      <path
        stroke={online ? "#22c55e" : "#94a3b8"}
        strokeWidth="3"
        fill="none"
        d="M269 312q13-13 26 0m-22 5q9-9 18 0m-14 5q5-5 10 0"
      />
      {event && (
        <g key={event} className={exit ? "leaving" : "entering"}>
          <Vehicle y={exit ? 174 : 217} index={1} angle={exit ? 180 : 0} />
        </g>
      )}
    </svg>
  );
}
export function ImpactScene({
  enabled,
  main,
  util,
  free,
}: {
  enabled: boolean;
  main: number;
  util: number;
  free: number;
}) {
  return (
    <svg
      viewBox="0 0 760 430"
      className={"scene " + (enabled ? "flow" : "jam")}
      aria-label="Illustrative animated street comparison"
    >
      <rect width="760" height="430" fill="#13293a" />
      {[0, 252, 504].map((x) => (
        <g key={x}>
          <Block
            x={x + 7}
            y={14}
            w={146}
            h={112}
            name={["MARKET", "METRO", "OFFICES"][x / 252]}
          />
          <Block x={x + 7} y={309} w={146} h={109} name="SHOPS" />
          <rect x={x + 163} width={79} height={430} fill="#24374b" />
          <path
            d={"M" + (x + 202) + " 0v430"}
            strokeDasharray="10 10"
            stroke="#798ba0"
            strokeWidth="2"
          />
          {Array.from({ length: 6 }, (_, n) => (
            <g
              key={n}
              transform={
                "translate(" +
                (x + 181) +
                " " +
                (23 + (n % 3) * 46 + (n >= 3 ? 291 : 0)) +
                ")"
              }
            >
              <rect
                width="27"
                height="43"
                x="-14"
                y="-22"
                stroke={enabled ? "#22c55e" : "#5b728b"}
                fill="none"
              />
              {(n * 3 + x / 252) % 18 < Math.round(util * 0.18) && (
                <Vehicle angle={90} index={n} />
              )}
            </g>
          ))}
          {enabled && (
            <g>
              <rect
                x={x + 98}
                y="93"
                width="95"
                height="36"
                rx="5"
                fill="#051d1a"
                stroke="#22c55e"
              />
              <text
                x={x + 145}
                y="116"
                fontSize={16}
                fill="#4ade80"
                textAnchor="middle"
              >
                P · {Math.floor(free / 3) + (x / 252 < free % 3 ? 1 : 0)} →
              </text>
            </g>
          )}
        </g>
      ))}
      <path d="M0 217H760" stroke="#34445c" strokeWidth="152" />
      <path d="M0 217H760" stroke="#263346" strokeWidth="144" />
      <path
        d="M0 217H760"
        stroke="#94a3b8"
        strokeWidth="2"
        strokeDasharray="18 10"
      />
      {Array.from({ length: Math.min(18, Math.round(main / 7)) }, (_, i) => (
        <g
          key={i}
          className="arrive"
          style={{ animationDelay: i * 0.15 + "s" }}
        >
          <Vehicle
            x={30 + (i % 3) * 49 + (Math.floor(i / 3) % 3) * 252}
            y={i < 9 ? 162 : 274}
            index={i}
          />
        </g>
      ))}
      {[0, 1].map((n) => (
        <g key={n} transform={n ? "translate(760 434) rotate(180)" : ""}>
          {Array.from({ length: 6 }, (_, i) => (
            <g
              key={i}
              className="drive"
              style={{ animationDelay: -i * (enabled ? 1 : 2.5) + "s" }}
            >
              <Vehicle y={244} index={i + n} />
            </g>
          ))}
        </g>
      ))}
      {enabled ? (
        <>
          <path
            d="M0 239H220V0"
            fill="none"
            stroke="#22d3ee"
            strokeDasharray="6 6"
            strokeWidth="3"
            className="dash"
          />
          <g className="turn">
            <Vehicle index={1} />
          </g>
        </>
      ) : (
        <g className="circleCar">
          <Vehicle index={4} />
        </g>
      )}
    </svg>
  );
}
