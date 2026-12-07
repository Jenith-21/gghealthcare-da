#!/usr/bin/env python3
"""Export the Appointments sheet of a clinic workbook to frontend/public/data/appointments.csv."""

import csv
import sys
import zipfile
from datetime import datetime, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
EPOCH = datetime(1899, 12, 30)
ROOT = Path(__file__).resolve().parents[2]
DESTINATION = Path(__file__).resolve().parents[1] / "public" / "data" / "appointments.csv"


def cell_value(cell: ET.Element) -> str:
    inline = cell.find(f"{NS}is")
    if inline is not None:
        return "".join((node.text or "") for node in inline.iter(f"{NS}t"))
    value = cell.find(f"{NS}v")
    return "" if value is None or value.text is None else value.text


def main() -> None:
    source = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "Appointments_Nov2024-Nov2026.xlsx")
    with zipfile.ZipFile(source) as workbook:
        sheet = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in sheet.findall(f"{NS}sheetData/{NS}row"):
        values = [""] * 9
        for cell in row.findall(f"{NS}c"):
            letters = "".join(character for character in cell.attrib["r"] if character.isalpha())
            values[ord(letters) - ord("A")] = cell_value(cell)
        if values[0] == "Appointment Date" or not values[0]:
            continue
        date = (EPOCH + timedelta(days=int(float(values[0])))).date().isoformat()
        amount = values[7].strip()
        basis = values[8].strip()
        if not amount and basis == "No invoice found":
            amount = ""
        elif not amount:
            amount = "0"
        patient = str(int(float(values[1]))) if values[1].strip() else ""
        rows.append([date, patient, values[2], values[3], values[4], values[5], values[6], amount, basis])
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    with DESTINATION.open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["Appointment Date", "Patient ID", "Appointment Type", "Clinician", "Clinic Site", "Payer Type", "Appointment Status", "Transaction Amount (£)", "Amount Basis"])
        writer.writerows(rows)
    print(f"Wrote {len(rows)} visits to {DESTINATION}")


if __name__ == "__main__":
    main()
