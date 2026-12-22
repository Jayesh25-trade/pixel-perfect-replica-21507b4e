import jsPDF from "jspdf";
import type { FormomaticChallan } from "@/types/challan";
import { formatDateUI, formatPartyName, formatTons2, formatTruckNo } from "@/lib/formatters";
import { ensureRobotoFonts } from "./pdfFontLoader";
import { drawAtLogoPdf } from "./pdfLogo";

export const AARAV_TRADERS_FIRM = {
  id: "aarav",
  displayName: "Aarav Traders",
  shortCode: "AT",
  invoicePrefix: "AT/",
  blessing: "|| Jai Gajanan ||",
  headerTitle: "AARAV TRADERS",
  subHeader: "COAL & BIOMASS BRIQUETTES TRADING",
  gstNo: "GSTIN: 27AKIPM5661P1ZE",
  address: "Shop No. 11, APMC Market, Shegaon - 444203, Maharashtra",
  city: "SHEGAON - 444203",
  state: "Maharashtra",
  stateCode: "27",
  phoneText: "Mob: +91 9881125511 / 7020709696",
  branchText: "Maharashtra (State Code: 27)",
  inAccountOf: "AARAV TRADERS",
  signatoryTitle: "AARAV TRADERS",
  signatoryPhone: "Mob : 9881125511",
};

export async function generateAaravChallanPdf(c: FormomaticChallan) {
  const doc = new jsPDF("p", "mm", "a4");
  const fontLoaded = await ensureRobotoFonts(doc);
  const activeFont = fontLoaded ? "Roboto" : "helvetica";

  const pageW = 210;
  const pageH = 297;
  const margin = 15;
  const contentW = pageW - margin * 2; // 180mm

  // 1. Top Blessing
  doc.setFont(activeFont, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(11, 37, 69); // #0B2545
  doc.text(AARAV_TRADERS_FIRM.blessing, pageW / 2, 12, { align: "center" });

  // 2. Corporate Header with AT Monogram Logo
  drawAtLogoPdf(doc, margin, 16, 13);

  const brandX = margin + 16;
  doc.setFont(activeFont, "bold");
  doc.setFontSize(18);
  doc.setTextColor(11, 37, 69); // #0B2545
  doc.text(AARAV_TRADERS_FIRM.headerTitle, brandX, 21.5);

  doc.setFont(activeFont, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 123, 85); // #0F7B55
  doc.text(AARAV_TRADERS_FIRM.subHeader, brandX, 26.5);

  doc.setFont(activeFont, "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(AARAV_TRADERS_FIRM.address, margin, 34);
  doc.text(`${AARAV_TRADERS_FIRM.gstNo}  |  ${AARAV_TRADERS_FIRM.phoneText}`, margin, 38.5);

  // Right Meta Box: Challan No & Date
  doc.setFont(activeFont, "bold");
  doc.setFontSize(13);
  doc.setTextColor(11, 37, 69);
  doc.text("DELIVERY CHALLAN", pageW - margin, 21.5, { align: "right" });

  doc.setFont(activeFont, "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 123, 85);
  doc.text(c.pc_no || "AT/--", pageW - margin, 27.5, { align: "right" });

  doc.setFont(activeFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const dateDisplay = c.date ? formatDateUI(c.date) : "-";
  doc.text(`Date: ${dateDisplay}`, pageW - margin, 34, { align: "right" });
  doc.text(AARAV_TRADERS_FIRM.branchText, pageW - margin, 38.5, { align: "right" });

  // Navy Divider
  doc.setDrawColor(11, 37, 69);
  doc.setLineWidth(0.5);
  doc.line(margin, 42.5, pageW - margin, 42.5);

  // 3. Recipient Card
  let y = 49;
  doc.setFillColor(245, 247, 250);
  doc.setDrawColor(217, 224, 234);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentW, 24, 1.5, 1.5, "FD");

  doc.setFont(activeFont, "bold");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text("TO (STORE DEPARTMENT / CONSIGNEE)", margin + 4, y + 6);

  doc.setFont(activeFont, "bold");
  doc.setFontSize(13);
  doc.setTextColor(11, 37, 69);
  doc.text(
    `M/s ${formatPartyName(c.party_name) || "________________________"}`,
    margin + 4,
    y + 14,
  );

  doc.setFont(activeFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Delivery Challan / Freight Advice", margin + 4, y + 20);

  // 4. Consignment Details Table
  y += 32;
  const isBriquette = String(c.material_type).toLowerCase().includes("briquette");
  const materialDisplay = isBriquette ? "Biomass Briquettes" : "India Coal / Import Coal";
  const qtyNum = parseFloat(c.quantity ?? "0");
  const qtyDisplay = !isNaN(qtyNum) && qtyNum > 0 ? formatTons2(qtyNum) : "________ t";
  const truckDisplay = formatTruckNo(c.truck_no) || "________________";

  const rows: Array<[string, string]> = [
    ["Truck Number", truckDisplay],
    ["Material", materialDisplay],
    ["Despatched Quantity", qtyDisplay],
    ["Freight Rate", c.freight_rate ? `₹${c.freight_rate}/t` : "-"],
    ["L.R. Number", c.lr_no || "-"],
    ["Transport / Of", formatPartyName(c.lr_of) || "-"],
    ["In Account Of", `M/s ${AARAV_TRADERS_FIRM.inAccountOf}`],
  ];

  // Section header
  doc.setFillColor(11, 37, 69);
  doc.rect(margin, y, contentW, 8, "F");
  doc.setFont(activeFont, "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text("DISPATCH PARTICULARS", margin + 4, y + 5.4);
  y += 8;

  rows.forEach(([label, value], idx) => {
    const rowH = 10;
    if (idx % 2 === 1) {
      doc.setFillColor(245, 247, 250);
      doc.rect(margin, y, contentW, rowH, "F");
    }
    doc.setDrawColor(217, 224, 234);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentW, rowH, "S");

    doc.setFont(activeFont, "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(label, margin + 4, y + 6.5);

    doc.setFont(activeFont, "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(11, 37, 69);
    doc.text(value, margin + 62, y + 6.5);

    y += rowH;
  });

  // 5. Signatory Section
  y += 18;
  doc.setFont(activeFont, "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("Receiver's Signature", margin, y + 18);
  doc.line(margin, y + 13, margin + 50, y + 13);

  doc.setFont(activeFont, "bold");
  doc.setFontSize(10);
  doc.setTextColor(11, 37, 69);
  doc.text(`For ${AARAV_TRADERS_FIRM.signatoryTitle}`, pageW - margin, y, { align: "right" });

  doc.setFont(activeFont, "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("Authorised Signatory", pageW - margin, y + 18, { align: "right" });

  // 6. Page Footer
  doc.setDrawColor(217, 224, 234);
  doc.setLineWidth(0.3);
  doc.line(margin, pageH - 12, pageW - margin, pageH - 12);

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("AARAV TRADERS  |  GSTIN: 27AKIPM5661P1ZE", margin, pageH - 7);
  doc.text("Delivery Challan", pageW / 2, pageH - 7, { align: "center" });
  doc.text("Page 1 of 1", pageW - margin, pageH - 7, { align: "right" });

  const safeFilename = `${(c.pc_no || "challan").replace(/[^a-zA-Z0-9_-]/g, "_")}_${c.truck_no || "truck"}.pdf`;
  doc.save(safeFilename);
}
