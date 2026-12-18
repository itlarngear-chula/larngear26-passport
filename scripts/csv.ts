interface ParsedCsvRecord {
  rowNumber: number;
  fields: Array<string>;
}

export function parseCsvRecords(
  content: string,
  strict: boolean,
): Array<ParsedCsvRecord> {
  const cleanContent = content.replace(/^\uFEFF/, "");
  const records: Array<ParsedCsvRecord> = [];

  let currentField = "";
  let currentFields: Array<string> = [];
  let inQuotes = false;
  let fieldStart = true;
  let lineNumber = 1;
  let recordStartLine = 1;
  let quoteStartLine = 1;
  let closedQuote = false;
  let hasCsvSyntax = false;

  const pushRecordIfNonEmpty = (): void => {
    currentFields.push(currentField.trim());
    const hasContent = currentFields.some((f) => f !== "");
    if (hasContent || (strict && hasCsvSyntax)) {
      records.push({ rowNumber: recordStartLine, fields: currentFields });
    }
    currentFields = [];
    currentField = "";
    fieldStart = true;
    closedQuote = false;
    hasCsvSyntax = false;
  };

  for (let i = 0; i < cleanContent.length; i++) {
    const char = cleanContent[i];

    if (inQuotes) {
      if (char === '"') {
        if (cleanContent[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
          closedQuote = true;
        }
      } else {
        if (char === "\r") {
          if (cleanContent[i + 1] === "\n") {
            i++;
          }
          lineNumber++;
          currentField += "\n";
        } else if (char === "\n") {
          lineNumber++;
          currentField += "\n";
        } else {
          currentField += char;
        }
      }
      continue;
    }

    if (strict && closedQuote && ![",", "\n", "\r"].includes(char)) {
      if (char === " " || char === "\t") continue;
      throw new Error(
        `Unexpected character after quoted field on row ${lineNumber}.`,
      );
    }
    if (char === '"' && fieldStart) {
      hasCsvSyntax = true;
      inQuotes = true;
      fieldStart = false;
      quoteStartLine = lineNumber;
    } else if (char === ",") {
      hasCsvSyntax = true;
      closedQuote = false;
      currentFields.push(currentField.trim());
      currentField = "";
      fieldStart = true;
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && cleanContent[i + 1] === "\n") {
        i++;
      }
      pushRecordIfNonEmpty();
      lineNumber++;
      recordStartLine = lineNumber;
    } else {
      if (fieldStart && (char === " " || char === "\t")) {
        // Ignore leading whitespace before a quoted or unquoted field
        continue;
      }
      if (strict && char === '"') {
        throw new Error(`Unexpected quote on row ${lineNumber}.`);
      }
      currentField += char;
      fieldStart = false;
    }
  }

  if (inQuotes) {
    throw new Error(
      `CSV parse error: unclosed quoted field starting on row ${quoteStartLine}.`,
    );
  }

  if (
    currentField !== "" ||
    currentFields.length > 0 ||
    (strict && hasCsvSyntax)
  ) {
    pushRecordIfNonEmpty();
  }

  return records;
}

export function parseCsv(
  content: string,
  { strict = false } = {},
): {
  headers: Array<string>;
  rows: Array<{
    rowNumber: number;
    values: Record<string, string>;
    fieldCount: number;
  }>;
} {
  const records = parseCsvRecords(content, strict);
  if (records.length === 0) {
    throw new Error("CSV file is empty.");
  }

  const headers = records[0].fields.map((h) => h.toLowerCase());
  if (!headers.includes("lg_id")) {
    throw new Error(
      `Missing required column "lg_id". Found headers: ${headers.join(", ")}`,
    );
  }

  const rows: Array<{
    rowNumber: number;
    values: Record<string, string>;
    fieldCount: number;
  }> = [];
  for (let i = 1; i < records.length; i++) {
    const { rowNumber, fields } = records[i];
    const values: Record<string, string> = Object.create(null);
    for (let col = 0; col < headers.length; col++) {
      values[headers[col]] = fields[col] ?? "";
    }
    rows.push({ rowNumber, values, fieldCount: fields.length });
  }

  return { headers, rows };
}
