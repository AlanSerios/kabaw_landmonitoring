"use client";

import { useAppStore } from "@/store";
import { Printer, Warning, DownloadSimple } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { useState, useEffect, useRef, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ibmPlexMono } from "@/app/fonts";

import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import WeeklyReportView from "./WeeklyReportView";
import { ReceiptPrinter, type PrintPhase } from "./ui/receipt-printer";
import { Button } from "@/components/base/buttons/button";
import { StatCard } from "@/components/ui/boardui/dashboard";
import { RiLeafLine, RiDropLine, RiMapPinLine, RiFileTextLine } from "@remixicon/react";

/* ─── Fonts ─── */
export default function ReportsTab() {
  const { scanResult, selectedLocation, locationName, activeReportMode } = useAppStore();
  const shouldReduceMotion = useReducedMotion();

  const printerRef = useRef<HTMLDivElement>(null);
  const receiptContentRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<PrintPhase>("idle");
  const paperReady = phase === "printed" || phase === "torn";
  const [receiptId, setReceiptId] = useState("");
  const [scanDate, setScanDate] = useState("");
  const [scanTime, setScanTime] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [qrUrl, setQrUrl] = useState("https://kabaw-landmonitoring.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setQrUrl(`${window.location.origin}?lat=${selectedLocation?.lat || 0}&lng=${selectedLocation?.lng || 0}`);
    }
  }, [selectedLocation]);

  /* ─── PDF Download handler ─── */
  const handleDownloadPDF = useCallback(async () => {
    if (!receiptContentRef.current || isGenerating) return;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(receiptContentRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
      });
      const imgData = canvas.toDataURL("image/png");
      const imgW = canvas.width;
      const imgH = canvas.height;

      // Receipt-shaped PDF (custom page size in mm)
      const pdfW = 80; // 80mm receipt width
      const pdfH = (imgH / imgW) * pdfW;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [pdfW, pdfH + 10] });
      pdf.addImage(imgData, "PNG", 0, 5, pdfW, pdfH);
      pdf.save(`Kabaw_Report_${receiptId || "receipt"}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setIsGenerating(false);
    }
  }, [isGenerating, receiptId]);

  /* ─── Print handler ─── */
  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  useEffect(() => {
    if (scanResult) {
      setPhase("idle");
      setReceiptId(`KBW-${Date.now().toString(36).toUpperCase()}`);
      setScanDate(
        new Date().toLocaleDateString("en-US", {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        })
      );
      setScanTime(
        new Date().toLocaleTimeString("en-US", {
          hour12: true,
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    }
  }, [scanResult]);

  const printReceipt = () => {
    setPhase(shouldReduceMotion ? "printed" : "printing");
    printerRef.current?.scrollIntoView({ block: "start", behavior: shouldReduceMotion ? "auto" : "smooth" });
  };
  if (activeReportMode === 'weekly') {
    return <WeeklyReportView />;
  }

  return (
    <>

      <div className="field-heading"><div><h1>Reports</h1><p><RiMapPinLine className="size-4" />{locationName || "Selected field"}</p></div></div>
      {scanResult && <div className="report-kpis"><StatCard icon={<RiLeafLine className="size-5" />} label="NDVI" value={Number.isFinite(scanResult.ndvi_score) ? scanResult.ndvi_score.toFixed(2) : "—"} footer="Vegetation greenness" /><StatCard icon={<RiDropLine className="size-5" />} label="NDWI" value={Number.isFinite(scanResult.ndwi_score) ? scanResult.ndwi_score.toFixed(2) : "—"} footer="Surface water indicator" /><StatCard icon={<RiFileTextLine className="size-5" />} label="Report format" value="Receipt" footer="Sentinel-2 observations" /></div>}
      <div className="workspace-content-panel report-workspace report-board flex flex-col relative">
        {!scanResult ? (
          <div className="history-empty border-0! bg-transparent! text-text-secondary">
            <Warning className="w-12 h-12 opacity-50" />
            <p className="font-medium text-sm">
              Select a field on the map to generate a report.
            </p>
            <Button onClick={()=>useAppStore.getState().setActiveTab("dashboard")}>Choose a location</Button>
          </div>
        ) : (
          <div className="report-layout">
            <div className="report-preview">
              <ReceiptPrinter phase={phase} onPrinted={() => setPhase("printed")} onTear={() => setPhase("torn")} printerRef={printerRef} fieldName={locationName || "Selected field"} action={<Button leadingIcon={Printer} disabled={phase === "printing" || isGenerating} onClick={phase === "printed" ? () => setPhase("torn") : printReceipt}>
                  {phase === "idle" ? "Print receipt" : phase === "printing" ? "Printing…" : phase === "printed" ? "Tear off" : "Print another receipt"}
                </Button>}>
                <div ref={receiptContentRef} className={`receipt-print ${ibmPlexMono.className}`}>
                  <header><strong>KABAW</strong><div>FIELD OBSERVATION</div></header>
                  <hr />
                  <b>{locationName || "Selected field"}</b>
                  {selectedLocation && <div>{selectedLocation.lat.toFixed(5)}, {selectedLocation.lng.toFixed(5)}</div>}
                  <div className="slip-row"><span>{scanDate}</span><span>{scanTime}</span></div>
                  <hr />
                  <div className="slip-row"><b>SENTINEL-2</b><b>VALUE</b></div>
                  <div className="slip-row"><span>NDVI · Greenness</span><strong>{scanResult.ndvi_score?.toFixed(3) ?? "—"}</strong></div>
                  <div className="slip-row"><span>NDWI · Surface water</span><strong>{scanResult.ndwi_score?.toFixed(3) ?? "—"}</strong></div>
                  <div className="slip-row"><span>Clear coverage</span><span>{typeof scanResult.clear_fraction === "number" ? Math.round(scanResult.clear_fraction * 100) + "%" : "Unavailable"}</span></div>
                  <hr />
                  <div className="slip-row"><b>Observed</b><b>{scanResult.observation_date || "Unavailable"}</b></div>
                  {scanResult.observation_period && <div>{scanResult.observation_period}</div>}
                  <p>Compare these readings with what you see in your field.</p>
                  <footer>
                    <QRCodeSVG value={qrUrl} size={76} bgColor="#fff" fgColor="#201e19" level="M" marginSize={4} />
                    <div>Scan to open field</div>
                    <b>{receiptId}</b>
                  </footer>
                </div>
              </ReceiptPrinter>
            </div>

            {/* ─── RIGHT: Action Area ─── */}
            <motion.div
              className="report-controls"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.12 },
                },
              }}
            >
              <motion.h1
                variants={{
                  hidden: { y: 20, opacity: 0 },
                  visible: {
                    y: 0,
                    opacity: 1,
                    transition: {
                      type: "spring",
                      damping: 20,
                      stiffness: 80,
                    },
                  },
                }}
                className="text-2xl font-semibold tracking-tight text-text-primary"
              >
                Satellite receipt
              </motion.h1>

              <motion.p
                variants={{
                  hidden: { y: 12, opacity: 0 },
                  visible: {
                    y: 0,
                    opacity: 1,
                    transition: {
                      type: "spring",
                      damping: 25,
                      stiffness: 120,
                    },
                  },
                }}
                className="text-[#52705f] dark:text-slate-400 max-w-sm text-sm md:text-base leading-relaxed"
              >
                Feed a receipt with your selected field’s Sentinel-2 readings. Then save it as a PDF or print a copy.
              </motion.p>

              <motion.div
                variants={{
                  hidden: { y: 12, opacity: 0 },
                  visible: {
                    y: 0,
                    opacity: 1,
                    transition: {
                      type: "spring",
                      damping: 25,
                      stiffness: 120,
                    },
                  },
                }}
                className="report-toolbar"
              >

                <Button variant="secondary" leadingIcon={DownloadSimple} onClick={handleDownloadPDF} disabled={isGenerating || !paperReady}>{isGenerating ? "Generating…" : "Download PDF"}</Button>
                <Button variant="secondary" leadingIcon={Printer} onClick={handlePrint} disabled={!paperReady}>Print to paper</Button>
              </motion.div>

            </motion.div>
          </div>
        )}
      </div>
    </>
  );
}
