import type jsPDF from "jspdf";

/**
 * Draws the Aarav Traders "AT" monogram in corporate navy (#0B2545) and green (#0F7B55)
 * at (x, y) in millimeters so PDFs match the header, login, and app icon.
 */
export function drawAtLogoPdf(doc: jsPDF, x: number, y: number, sizeMm = 11) {
  const barH = sizeMm * 0.16;

  // Navy badge
  doc.setFillColor(11, 37, 69); // #0B2545
  doc.roundedRect(x, y, sizeMm, sizeMm, 1.8, 1.8, "F");

  // Green bottom bar
  doc.setFillColor(15, 123, 85); // #0F7B55
  doc.rect(x, y + sizeMm - barH, sizeMm, barH, "F");

  // White AT monogram
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(sizeMm * 1.45);
  doc.text("AT", x + sizeMm / 2, y + sizeMm * 0.62, { align: "center" });
}
