"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode, RefObject } from "react";

export type PrintPhase = "idle" | "printing" | "printed" | "torn";

const tearDistance = 72;
const feed = [0];
const feedTimes = [0];
const lineWeights = Array.from({ length: 21 }, (_, line) =>
  [4, 11, 16].includes(line) ? 1.8 : 1 + (line % 3) * 0.12);
const totalFeedTime = lineWeights.reduce((total, weight) => total + weight, 0);
let elapsed = 0;
lineWeights.forEach((weight, line) => {
  const progress = (line + 1) / lineWeights.length;
  feed.push(progress, progress);
  feedTimes.push((elapsed + weight * 0.6) / totalFeedTime);
  elapsed += weight;
  feedTimes.push(elapsed / totalFeedTime);
});
feedTimes[feedTimes.length - 1] = 1;

export function ReceiptPrinter({ children, phase, onPrinted, onTear, printerRef, action, fieldName }: {
  children: ReactNode;
  action: ReactNode;
  fieldName: string;
  phase: PrintPhase;
  onPrinted: () => void;
  onTear: () => void;
  printerRef: RefObject<HTMLDivElement | null>;
}) {
  const reduce = useReducedMotion();
  const step = phase === "printing" && !reduce;
  const detachable = phase === "printed";
  const torn = phase === "torn";

  return (
    <div ref={printerRef} className="receipt-printer" data-printer-phase={phase}>
      <div className="receipt-printer-head">
        <div className="receipt-printer-display">
          <div className="receipt-display-field"><small>Field receipt</small><strong title={fieldName}>{fieldName}</strong></div>
          <div className="receipt-printer-status" role="status">
            {phase === "printing" ? "Feeding paper" : phase === "printed" ? "Ready to tear" : phase === "torn" ? "Detached" : "Ready"}
            <i aria-hidden="true" data-printing={step} />
          </div>
        </div>
        {action}
        <span className="receipt-printer-slot" aria-hidden="true" />
      </div>
      {phase !== "idle" && (
        <div className="receipt-feed">
        <motion.div
          key={step ? "feed" : "paper"}
          className="receipt-sheet"
          initial={step ? { y: "-101%" } : false}
          animate={step ? { y: feed.map(progress => `${(progress - 1) * 101}%`) }
            : torn && !reduce ? { y: [0, 3, 27, 20], rotate: [0, -2.5, 1.5, -0.6] }
            : { y: 0, rotate: 0 }}
          transition={step ? { duration: 1.85, times: feedTimes, ease: "linear" }
            : { duration: reduce ? 0 : 0.48, ease: "easeOut" }}
          onAnimationComplete={() => { if (phase === "printing") onPrinted(); }}
        >
          <div className="receipt-sheet-content" aria-hidden={step}>{children}</div>
          {detachable && (
            <motion.div
              className="receipt-tear-grip"
              aria-hidden="true"
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.27}
              dragMomentum={false}
              dragSnapToOrigin
              onDragEnd={(_, info) => { if (info.offset.y >= tearDistance) onTear(); }}
            >
              <span />Pull down to tear
            </motion.div>
          )}
        </motion.div>
        </div>
      )}
    </div>
  );
}


