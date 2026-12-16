import { Truck, MapPin, Plus, Minus, LocateFixed } from "lucide-react";
import { useState } from "react";
export default function RouteMap({ booked }: { booked: boolean }) {
  const [zoom, setZoom] = useState(1);
  return (
    <div className="map">
      <div style={{ transform: "scale(" + zoom + ")" }} className="atlas">
        <svg
          viewBox="0 0 720 330"
          preserveAspectRatio="none"
          role="img"
          aria-label="Illustrative Dover delivery route from the driver to stop 4821"
        >
          <defs>
            <pattern
              id="urban"
              width="134"
              height="87"
              patternUnits="userSpaceOnUse"
            >
              <rect width="134" height="87" fill="#eeeae1" />
              <path
                d="M0 0H134V87H0Z M0 43H134 M49 0V43M92 43V87"
                stroke="white"
                strokeWidth="5"
                fill="none"
              />
              <path
                d="M15 12h21v17H15zM65 12h38v21H65zM12 57h66v17H12zM108 59h10v17h-10z"
                fill="#e5e1d7"
              />
            </pattern>
          </defs>
          <g transform="rotate(-22 360 165)">
            <rect
              x="-150"
              y="-200"
              width="1100"
              height="800"
              fill="url(#urban)"
            />
            <path
              d="M137 3H264V84H137Z M406 266h124v80H406Z M5 270h125V380H5Z M540 5h80v77h-80z"
              fill="#c8dfbd"
            />
            <path
              d="M535 -150Q483 4 558 102T586 246T676 500"
              fill="none"
              stroke="#d2e6c5"
              strokeWidth="68"
            />
            <path
              d="M534 -150Q476 4 558 102T586 246T676 500"
              fill="none"
              stroke="#aad6e7"
              strokeWidth="37"
            />
            <g stroke="#fff" strokeWidth="11" fill="none">
              <path d="M-50 174H900M268 -150V540M-60 260H850M402 -190V410M-10 87H760M134 -100V510" />
            </g>
            <g
              fontSize="11"
              letterSpacing="1.2"
              fill="#878985"
              fontWeight="700"
            >
              <text x="310" y="91">
                DIVISION ST
              </text>
              <text x="290" y="264">
                LOOCKERMAN ST
              </text>
              <text x="30" y="177">
                FOREST ST
              </text>
              <text transform="translate(405 235) rotate(-90)">STATE ST</text>
              <text x="154" y="55" fill="#608454">
                THE GREEN
              </text>
              <text transform="translate(564 192) rotate(73)" fill="#4c8eaa">
                St. Jones River
              </text>
            </g>
            <path
              d="M-10 305H134V261H206"
              fill="none"
              stroke="#888e92"
              strokeWidth="4"
              strokeDasharray="7 6"
            />
            <path
              d="M206 261H268V174H495"
              fill="none"
              stroke="white"
              strokeLinejoin="round"
              strokeWidth="12"
            />
            <path
              d="M206 261H268V174H495"
              fill="none"
              stroke={booked ? "#169169" : "#ea5426"}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="268"
              cy="174"
              r="6"
              fill="white"
              stroke="#283235"
              strokeWidth="3"
            />
            <circle
              cx="495"
              cy="174"
              r="8"
              fill="#253335"
              stroke="#fff"
              strokeWidth="4"
            />
          </g>
        </svg>
        <span className="truck">
          <Truck size={19} />
        </span>
        <span className="pin">
          <MapPin size={15} /> Stop 4821
        </span>
      </div>
      <span className="city">
        <LocateFixed size={14} /> Dover, DE
      </span>
      <div className="zoom">
        <button
          aria-label="Zoom in"
          onClick={() => setZoom(Math.min(1.6, zoom + 0.2))}
        >
          <Plus size={16} />
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => setZoom(Math.max(0.8, zoom - 0.2))}
        >
          <Minus size={16} />
        </button>
      </div>
    </div>
  );
}
