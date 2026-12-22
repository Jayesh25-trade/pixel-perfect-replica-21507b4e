import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { LedgerEntry } from "@/components/parties/PartyStatementModal";
import { formatDate } from "@/lib/calculations";
import { formatPartyName, formatTruckNo, normalizeRupeeText } from "@/lib/formatters";
import { formatINR2 } from "./exportCaReports";
import { ensureRobotoFonts } from "./pdfFontLoader";
import { drawAtLogoPdf } from "./pdfLogo";

interface PartyLedgerPdfData {
  partyName: string;
  partyType: "supplier" | "agency" | "buyer";
  partyPhone?: string | null | undefined;
  partyCreditDays?: number | null | undefined;
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingType: "Dr" | "Cr" | "Nil";
}

/**
 * Converts a numeric amount to Indian English words.
 */
export function numberToIndianWords(amount: number): string {
  if (!amount || isNaN(amount) || amount === 0) return "Rupees Zero Only";
  const abs = Math.abs(amount);
  const intPart = Math.floor(abs);
  const decPart = Math.round((abs - intPart) * 100);

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function convertTwoDigits(n: number): string {
    if (n === 0) return "";
    if (n < 20) return ones[n] ?? "";
    const t = Math.floor(n / 10);
    const o = n % 10;
    return `${tens[t]}${o ? " " + ones[o] : ""}`;
  }

  function convertThreeDigits(n: number): string {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    let res = "";
    if (h > 0) res += `${ones[h]} Hundred`;
    if (rem > 0) res += `${res ? " " : ""}${convertTwoDigits(rem)}`;
    return res;
  }

  const crore = Math.floor(intPart / 10000000);
  const lakh = Math.floor((intPart % 10000000) / 100000);
  const thousand = Math.floor((intPart % 100000) / 1000);
  const hundredAndBelow = intPart % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${convertThreeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertTwoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertTwoDigits(thousand)} Thousand`);
  if (hundredAndBelow > 0) parts.push(convertThreeDigits(hundredAndBelow));

  let result = parts.length > 0 ? parts.join(" ") : "Zero";
  result = `Rupees ${result}`;
  if (decPart > 0) {
    result += ` and ${convertTwoDigits(decPart)} Paise`;
  }
  result += " Only";
  return result;
}

export async function generatePartyLedgerPdf(data: PartyLedgerPdfData) {
  const doc = new jsPDF("p", "mm", "a4");
  const fontLoaded = await ensureRobotoFonts(doc);
  const activeFont = fontLoaded ? "Roboto" : "helvetica";

  const pageW = 210;
  const pageH = 297;
  const marginL = 15;
  const marginR = 15;
  const contentW = pageW - marginL - marginR; // 180mm

  const cleanPartyName = formatPartyName(data.partyName);

  const groupLabel =
    data.partyType === "supplier"
      ? "Sundry Creditor (Supplier)"
      : data.partyType === "agency"
        ? "Sundry Creditor (Transporter)"
        : "Sundry Debtor (Buyer / Customer)";

  const dates = data.entries
    .map((e) => e.date)
    .filter(Boolean)
    .sort();
  const fromDate = dates.length > 0 ? formatDate(dates[0]!) : formatDate(new Date());
  const toDate = dates.length > 0 ? formatDate(dates[dates.length - 1]!) : formatDate(new Date());
  const todayStr = formatDate(new Date().toISOString().split("T")[0]);

  // 1. TOP BLESSING & HEADER WITH AT LOGO
  doc.setFont(activeFont, "bold");
  doc.setFontSize(8);
  doc.setTextColor(11, 37, 69); // Navy #0B2545
  doc.text("|| Jai Gajanan ||", pageW / 2, 11, { align: "center" });

  drawAtLogoPdf(doc, marginL, 14, 12);

  const brandX = marginL + 15;
  doc.setFont(activeFont, "bold");
  doc.setFontSize(17);
  doc.setTextColor(11, 37, 69); // #0B2545
  doc.text("AARAV TRADERS", brandX, 19.5);

  doc.setFont(activeFont, "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 123, 85); // Green #0F7B55
  doc.text("COAL & BIOMASS BRIQUETTES TRADING", brandX, 24.5);

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Shop No. 11, APMC Market, Shegaon - 444203, Maharashtra", marginL, 30);
  doc.text("GSTIN: 27AKIPM5661P1ZE  |  Mob: +91 9881125511 / 7020709696", marginL, 34);

  // Right Header
  doc.setFont(activeFont, "bold");
  doc.setFontSize(13);
  doc.setTextColor(11, 37, 69);
  doc.text("STATEMENT OF ACCOUNT", pageW - marginR, 19.5, { align: "right" });

  doc.setFont(activeFont, "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 123, 85); // #0F7B55
  doc.text("PARTY LEDGER & KHATA", pageW - marginR, 24.5, { align: "right" });

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`As on: ${todayStr}`, pageW - marginR, 30, { align: "right" });
  doc.text(`Period: ${fromDate} to ${toDate}`, pageW - marginR, 34, { align: "right" });

  doc.setDrawColor(11, 37, 69);
  doc.setLineWidth(0.5);
  doc.line(marginL, 37.5, pageW - marginR, 37.5);

  // 2. PARTY INFORMATION BLOCK
  const partyBoxY = 40.5;
  const partyBoxH = 20;
  doc.setFillColor(245, 247, 250);
  doc.setDrawColor(217, 224, 234);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginL, partyBoxY, contentW, partyBoxH, 1.5, 1.5, "FD");

  doc.setFont(activeFont, "bold");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text("ACCOUNT / PARTY DETAILS", marginL + 4, partyBoxY + 4.5);

  doc.setFont(activeFont, "bold");
  doc.setFontSize(11);
  doc.setTextColor(11, 37, 69);
  doc.text(cleanPartyName, marginL + 4, partyBoxY + 10);

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Group: ${groupLabel}`, marginL + 4, partyBoxY + 14.5);
  if (data.partyPhone) {
    doc.text(`Contact: ${data.partyPhone}`, marginL + 4, partyBoxY + 18);
  }

  const rightColX = pageW - marginR - 60;
  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Credit Terms:", rightColX, partyBoxY + 5.5);
  doc.setFont(activeFont, "bold");
  doc.setTextColor(11, 37, 69);
  doc.text(
    data.partyCreditDays ? `${data.partyCreditDays} Days` : "Net 30 Days",
    pageW - marginR - 4,
    partyBoxY + 5.5,
    { align: "right" },
  );

  doc.setFont(activeFont, "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Total Transactions:", rightColX, partyBoxY + 11);
  doc.setFont(activeFont, "bold");
  doc.setTextColor(11, 37, 69);
  doc.text(`${data.entries.length} Entries`, pageW - marginR - 4, partyBoxY + 11, {
    align: "right",
  });

  doc.setFont(activeFont, "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Firm Location:", rightColX, partyBoxY + 16.5);
  doc.setFont(activeFont, "bold");
  doc.setTextColor(11, 37, 69);
  doc.text("Shegaon, Maharashtra", pageW - marginR - 4, partyBoxY + 16.5, { align: "right" });

  // 3. SUMMARY ROW (4 equal white cards)
  const cardsY = partyBoxY + partyBoxH + 4;
  const cardGap = 3;
  const cardW = (contentW - cardGap * 3) / 4;
  const cardH = 15;

  const isReceivable = data.closingType === "Dr";
  const isPayable = data.closingType === "Cr";

  const cards = [
    {
      label: "OPENING BALANCE",
      value: "₹0.00",
      sub: "Brought Forward",
      accent: [11, 37, 69] as [number, number, number],
    },
    {
      label: "TOTAL DEBITS (DR)",
      value: formatINR2(data.totalDebit),
      sub: "Billed / Charged",
      accent: [11, 37, 69] as [number, number, number],
    },
    {
      label: "TOTAL CREDITS (CR)",
      value: formatINR2(data.totalCredit),
      sub: "Paid / Received",
      accent: [15, 123, 85] as [number, number, number],
    },
    {
      label: "CLOSING BALANCE",
      value: `${formatINR2(data.closingBalance)}\u00A0${data.closingType}`,
      sub: isReceivable
        ? "(Receivable from party)"
        : isPayable
          ? "(Payable to party)"
          : "(Account Settled)",
      accent: isReceivable
        ? ([15, 123, 85] as [number, number, number])
        : isPayable
          ? ([179, 38, 30] as [number, number, number])
          : ([11, 37, 69] as [number, number, number]),
    },
  ];

  cards.forEach((c, idx) => {
    const cx = marginL + idx * (cardW + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(217, 224, 234);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cardsY, cardW, cardH, 1.5, 1.5, "FD");

    doc.setFillColor(...c.accent);
    doc.rect(cx, cardsY, 1.2, cardH, "F");

    doc.setFont(activeFont, "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);
    doc.text(c.label, cx + 3, cardsY + 4.5);

    doc.setFont(activeFont, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(11, 37, 69);
    doc.text(c.value, cx + 3, cardsY + 9.5);

    doc.setFont(activeFont, "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);
    doc.text(c.sub, cx + 3, cardsY + 13.5);
  });

  // 4. LEDGER TABLE — Wide amount columns so Balance (e.g. ₹13,21,217.68 Dr) stays on ONE line
  const tableStartY = cardsY + cardH + 4;
  const tableRows: string[][] = [];

  tableRows.push(["-", "Opening Balance", "-", "-", "-", "₹0.00\u00A0Dr"]);

  data.entries.forEach((e) => {
    const cleanParticulars = normalizeRupeeText(e.particulars);
    const cleanRef = e.reference ? formatTruckNo(e.reference) : "-";
    tableRows.push([
      formatDate(e.date),
      cleanParticulars,
      cleanRef,
      e.debit > 0 ? formatINR2(e.debit) : "-",
      e.credit > 0 ? formatINR2(e.credit) : "-",
      `${formatINR2(e.runningBalance)}\u00A0${e.balanceType}`,
    ]);
  });

  tableRows.push([
    "-",
    "Closing Balance Carried Forward",
    "-",
    "-",
    "-",
    `${formatINR2(data.closingBalance)}\u00A0${data.closingType}`,
  ]);

  // Column widths sum to 180mm:
  // Date (19) | Particulars (51) | Ref/Truck (24) | Debit (26) | Credit (26) | Balance (34) = 180mm
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginL, right: marginR, top: 22, bottom: 18 },
    showHead: "everyPage",
    head: [["DATE", "PARTICULARS", "REF / TRUCK", "DEBIT (DR)", "CREDIT (CR)", "BALANCE"]],
    body: tableRows,
    foot: [
      [
        "TOTALS",
        "Total Debits, Credits & Net Balance",
        "-",
        formatINR2(data.totalDebit),
        formatINR2(data.totalCredit),
        `${formatINR2(data.closingBalance)}\u00A0${data.closingType}`,
      ],
    ],
    theme: "plain",
    styles: {
      font: activeFont,
      fontSize: 7.5,
      cellPadding: { top: 2.2, right: 1.8, bottom: 2.2, left: 1.6 },
      textColor: [11, 37, 69],
      lineWidth: 0.15,
      lineColor: [217, 224, 234],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [11, 37, 69], // #0B2545 Navy
      textColor: [255, 255, 255],
      font: activeFont,
      fontStyle: "bold",
      fontSize: 7.3,
      halign: "left",
      cellPadding: { top: 2.6, right: 1.8, bottom: 2.6, left: 1.6 },
    },
    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },
    footStyles: {
      fillColor: [238, 242, 246],
      textColor: [11, 37, 69],
      font: activeFont,
      fontStyle: "bold",
      fontSize: 7.5,
      lineWidth: 0.25,
      lineColor: [11, 37, 69],
    },
    columnStyles: {
      0: { cellWidth: 19, halign: "left" },
      1: { cellWidth: 51, halign: "left" },
      2: { cellWidth: 24, halign: "left" },
      3: { cellWidth: 26, halign: "right" },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: 34, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "head" && [3, 4, 5].includes(hookData.column.index)) {
        hookData.cell.styles.halign = "right";
      }
      if (hookData.section === "foot" && [3, 4, 5].includes(hookData.column.index)) {
        hookData.cell.styles.halign = "right";
      }
    },
    didDrawPage: () => {
      const currentPage = doc.getNumberOfPages();
      if (currentPage > 1) {
        drawAtLogoPdf(doc, marginL, 7, 7);
        doc.setFont(activeFont, "bold");
        doc.setFontSize(8);
        doc.setTextColor(11, 37, 69);
        doc.text("AARAV TRADERS · STATEMENT OF ACCOUNT", marginL + 9, 11.5);

        doc.setFont(activeFont, "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Party: ${cleanPartyName}`, pageW - marginR, 11.5, { align: "right" });

        doc.setDrawColor(217, 224, 234);
        doc.setLineWidth(0.3);
        doc.line(marginL, 15, pageW - marginR, 15);
      }
    },
  });

  // 5. POST-TABLE FOOTER CONTENT
  const autoTableDoc = doc as unknown as { lastAutoTable?: { finalY: number } };
  let currentY = (autoTableDoc.lastAutoTable?.finalY ?? tableStartY + 50) + 4;

  if (currentY + 42 > pageH - 18) {
    doc.addPage();
    currentY = 20;
  }

  const wordsText = `Closing balance: ${numberToIndianWords(data.closingBalance)} (${data.closingType})`;
  doc.setFillColor(245, 247, 250);
  doc.setDrawColor(217, 224, 234);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginL, currentY, contentW, 7.5, 1, 1, "FD");

  doc.setFont(activeFont, "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(11, 37, 69);
  doc.text(wordsText, marginL + 3, currentY + 5);

  currentY += 10.5;

  const bankBoxW = 98;
  const bankBoxH = 23;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(217, 224, 234);
  doc.roundedRect(marginL, currentY, bankBoxW, bankBoxH, 1.5, 1.5, "FD");

  doc.setFont(activeFont, "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(11, 37, 69);
  doc.text("BANK REMITTANCE DETAILS (AARAV TRADERS)", marginL + 3, currentY + 4.5);

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text("Bank Name: State Bank of India (SBI)", marginL + 3, currentY + 8.8);
  doc.text("Account Name: AARAV TRADERS", marginL + 3, currentY + 12.3);
  doc.text("Account No: 39820150921", marginL + 3, currentY + 15.8);
  doc.text(
    "Branch & IFSC: Shegaon APMC Branch  |  IFSC: SBIN0000481",
    marginL + 3,
    currentY + 19.3,
  );

  const sigX = pageW - marginR;
  doc.setFont(activeFont, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(11, 37, 69);
  doc.text("For AARAV TRADERS", sigX, currentY + 5, { align: "right" });

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Authorised Signatory", sigX, currentY + 20, { align: "right" });

  currentY += bankBoxH + 4;

  doc.setFont(activeFont, "normal");
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Notes: Please verify this statement and report discrepancies within 7 days.",
    marginL,
    currentY + 2,
  );

  // 6. GLOBAL FOOTER ON ALL PAGES
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(217, 224, 234);
    doc.setLineWidth(0.3);
    doc.line(marginL, pageH - 11, pageW - marginR, pageH - 11);

    doc.setFont(activeFont, "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);

    doc.text("AARAV TRADERS  |  GSTIN: 27AKIPM5661P1ZE", marginL, pageH - 6.5);
    doc.text("Statement of Account", pageW / 2, pageH - 6.5, { align: "center" });
    doc.text(`Page ${i} of ${totalPages}`, pageW - marginR, pageH - 6.5, { align: "right" });
  }

  const cleanFileParty = cleanPartyName.replace(/[^a-zA-Z0-9]/g, "_");
  const fileName = `Aarav_Traders_Ledger_${cleanFileParty}_${new Date().toISOString().split("T")[0]}.pdf`;
  doc.save(fileName);
}
