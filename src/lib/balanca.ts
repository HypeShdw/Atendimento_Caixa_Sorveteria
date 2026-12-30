export type LeituraBalanca = {
  pesoKg: number | null;
  rawText: string;
  rawHex: string;
  byteCount: number;
};

function extrairPesoContinuo(buffer: string): number | null {
  // 1. Formato decimal completo delimitado (ex: "0.385\r", "0,385\n", " 0.385 ")
  const matchDecimal = buffer.match(/(?:^|[\x02\sA-Za-z:])(\d{1,2}[.,]\d{3})(?=[\x03\r\n\sA-Za-z]|$)/);
  if (matchDecimal) {
    return Number(matchDecimal[1].replace(",", "."));
  }

  // 2. Formato inteiro em gramas delimitado por STX/ETX ou CR/LF (ex: "\x0200385\x03" ou "000385\r\n")
  const matchInteiro = buffer.match(/(?:[\x02\r\n])(\d{5,6})(?=[\x03\r\n])/);
  if (matchInteiro) {
    return Number(matchInteiro[1]) / 1000;
  }

  return null;
}

export async function lerPesoDaBalanca(
  port: SerialPort,
  timeoutMs = 2500
): Promise<LeituraBalanca> {
  if (!port.readable) {
    return { pesoKg: null, rawText: "", rawHex: "", byteCount: 0 };
  }

  const reader = port.readable.getReader();
  const decoder = new TextDecoder("latin1");
  const bytesColetados: number[] = [];
  let buffer = "";

  const timerTimeout = setTimeout(() => {
    reader.cancel().catch(() => {});
  }, timeoutMs);

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value && value.length > 0) {
        bytesColetados.push(...value);
        buffer += decoder.decode(value, { stream: true });

        const peso = extrairPesoContinuo(buffer);
        if (peso !== null) {
          return {
            pesoKg: peso,
            rawText: buffer.trim(),
            rawHex: bytesColetados.map((b) => b.toString(16).padStart(2, "0")).join(" "),
            byteCount: bytesColetados.length,
          };
        }
      }
    }

    return {
      pesoKg: null,
      rawText: buffer.trim(),
      rawHex: bytesColetados.map((b) => b.toString(16).padStart(2, "0")).join(" "),
      byteCount: bytesColetados.length,
    };
  } catch {
    return {
      pesoKg: null,
      rawText: buffer.trim(),
      rawHex: bytesColetados.map((b) => b.toString(16).padStart(2, "0")).join(" "),
      byteCount: bytesColetados.length,
    };
  } finally {
    clearTimeout(timerTimeout);
    try {
      reader.releaseLock();
    } catch {}
  }
}